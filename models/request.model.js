const mongoose = require("mongoose");
const Counter = require("./counter.model.js");

const requestSchema = new mongoose.Schema(
  {
    referenceCode: {
      type: String,
      unique: true,
      sparse: true,
      immutable: true,
    },
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },
    patientName: { type: String, required: true, trim: true, maxlength: 120 },
    bloodType: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
      required: true,
    },
    units: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
      validate: Number.isInteger,
      default: 1,
    },
    urgency: { type: String, enum: ["normal", "urgent", "critical"], default: "normal" },
    neededBy: { type: Date, required: true },
    governorate: { type: String, required: true, trim: true, maxlength: 100 },
    area: { type: String, required: true, trim: true, maxlength: 200 },
    status: {
      type: String,
      enum: [
        "pending",
        "approved",
        "rejected",
        "completed",
        "cancelled",
        "expired",
      ],
      default: "pending",
    },
    note: { type: String, trim: true, maxlength: 2000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
    trust: {
      type: String,
      enum: ["verified", "looks_valid", "needs_review", "pending"],
      default: "pending",
    },
    pledgedUnits: { type: Number, default: 0, min: 0 },
    reason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "عملية جراحية مجدولة",
    },
    department: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "قسم الجراحة",
    },
    relation: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "قريب المريض",
    },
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

requestSchema.pre("validate", async function () {
  if (!this.isNew) return;

  if (!this.referenceCode) {
    const year = new Date().getFullYear();
    const n = await Counter.next(`request-${year}`);
    this.referenceCode = `BL-${year}-${String(n).padStart(6, "0")}`; // BL-2026-000001
  }

  // governorate / area default to the hospital's (real data, not fake)
  if ((!this.governorate || !this.area) && this.hospitalId) {
    const hospital = await this.model("Hospital")
      .findById(this.hospitalId)
      .select("governorate area");
    if (hospital) {
      if (!this.governorate) this.governorate = hospital.governorate;
      if (!this.area) this.area = hospital.area;
    }
  }
});

requestSchema.index({ status: 1, createdAt: -1 });
module.exports = mongoose.model("Request", requestSchema);
