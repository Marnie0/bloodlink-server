const mongoose = require("mongoose");

const reportSchema = new mongoose.Schema(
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
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: "Request" },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    category: {
      type: String,
      enum: ["money", "misinformation", "abuse", "other"],
      required: true,
    },
    priority: { type: String, enum: ["normal", "high"], default: "normal" },
    details: { type: String, required: true, trim: true, maxlength: 5000 },
    evidence: { type: String, trim: true, maxlength: 5000, default: "" },
    status: {
      type: String,
      enum: ["open", "dismissed", "warned", "banned"],
      default: "open",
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

reportSchema.index({ status: 1, createdAt: -1 });
module.exports = mongoose.model("Report", reportSchema);
