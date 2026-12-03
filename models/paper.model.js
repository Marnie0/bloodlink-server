const mongoose = require("mongoose");

const paperSchema = new mongoose.Schema(
  {
    referenceCode: {
      type: String,
      unique: true,
      sparse: true,
      immutable: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Request",
      required() {
        return this.type === "blood_request";
      },
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    type: {
      type: String,
      enum: ["blood_request", "blood_certificate"],
      required: true,
    },
    bloodType: { type: String, enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], required: true },
    documentUrl: {
      type: String,
      required: true,
      maxlength: 2048,
      validate: {
        validator(value) {
          try {
            const url = new URL(value);
            return url.protocol === "https:" && !url.username && !url.password;
          } catch (error) {
            return false;
          }
        },
        message: "A valid HTTPS document URL is required",
      },
    },
    issue: { type: String, trim: true, maxlength: 1000, default: "" },
    urgent: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    note: { type: String, trim: true, maxlength: 2000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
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

paperSchema.index({ status: 1, createdAt: -1 });
// One request document prevents conflicting decisions from multiple papers.
paperSchema.index(
  { requestId: 1 },
  {
    unique: true,
    partialFilterExpression: { requestId: { $type: "objectId" } },
  },
);
module.exports = mongoose.model("Paper", paperSchema);
