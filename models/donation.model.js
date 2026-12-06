
const mongoose = require("mongoose");
const Counter = require("./counter.model.js");


const STATUSES = ["pledged", "cancelled", "donated", "no_show", "deferred"];
const OUTCOMES = ["donated", "no_show", "deferred"]; // what a donor / requester / hospital can say happened
const HOLDS_UNIT = ["pledged", "donated"]; // statuses that use up one of request.units

const donationSchema = new mongoose.Schema(
  {
    code: { type: String, unique: true, sparse: true, immutable: true }, // AP-2026-118204
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Request",
      required: true,
      immutable: true,
    },
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    // copied from the request so the hospital side can query without a join
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      immutable: true,
    },
    validUntil: { type: Date, required: true }, // = request.neededBy

    status: { type: String, enum: STATUSES, default: "pledged" },

    donorConfirmed: { type: String, enum: [...OUTCOMES, null], default: null },
    requesterConfirmed: {
      type: String,
      enum: [...OUTCOMES, null],
      default: null,
    },
    confirmedBy: {
      type: String,
      enum: ["hospital_qr", "self_confirmed", null], // "hospital_qr" also covers a code typed by hospital staff
      default: null,
      required: function () {
        return OUTCOMES.includes(this.status);
      },
    },
    confirmedAt: Date, // set automatically when the outcome is final (for the history page)

    // Internal note from hospital staff. Hidden from normal queries, never shown to donors/requesters.
    hospitalNote: { type: String, trim: true, maxlength: 500, select: false },
  },
  {
    timestamps: true,
    strict: "throw",
    optimisticConcurrency: true,
    toJSON: {
      transform(doc, result) {
        result.id = result._id;
        delete result._id;
        delete result.__v;
        return result;
      },
    },
  },
);

// One donation per donor per request (also makes "donations of this request" fast)
donationSchema.index({ requestId: 1, donorId: 1 }, { unique: true });

// Shared constants, so nobody writes the strings by hand
donationSchema.statics.STATUSES = STATUSES;
donationSchema.statics.OUTCOMES = OUTCOMES;
donationSchema.statics.HOLDS_UNIT = HOLDS_UNIT;


donationSchema.pre("validate", async function () {
  if (this.isNew && !this.code) {
    const year = new Date().getFullYear();
    const n = await Counter.next(`donation-${year}`);
    this.code = `AP-${year}-${String(n).padStart(6, "0")}`; // AP-2026-000001

  }
  if (OUTCOMES.includes(this.status) && !this.confirmedAt) {
    this.confirmedAt = new Date();
  }
});

// Self-confirm path (non-partner hospitals). Call after setting donorConfirmed / requesterConfirmed.
// Returns true if the status changed, so the controller knows to adjust request.pledgedUnits.
donationSchema.methods.settle = function () {
  if (this.status !== "pledged") return false;
  const d = this.donorConfirmed;
  const r = this.requesterConfirmed;

  let outcome = null;
  if (r === "donated" && d === "donated") outcome = "donated";
  else if ((r === "no_show" || r === "deferred") && d !== "donated")
    outcome = r;
  if (!outcome) return false; // waiting for the other side, or they disagree

  this.status = outcome;
  this.confirmedBy = "self_confirmed";
  return true;
};

// Partner hospital path: the hospital's word is final, no donor/requester agreement needed.
// Returns true if the status changed, so the controller knows to adjust the request.
donationSchema.methods.recordByHospital = function (outcome) {
  if (this.status !== "pledged" || !OUTCOMES.includes(outcome)) return false;
  this.status = outcome;
  this.confirmedBy = "hospital_qr";
  return true;
};

module.exports = mongoose.model("Donation", donationSchema);
