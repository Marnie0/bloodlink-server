const mongoose = require("mongoose");

const moderationActionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reportId: { type: mongoose.Schema.Types.ObjectId, ref: "Report" },
    action: { type: String, enum: ["warn", "ban", "unban"], required: true },
    note: { type: String, required: true, trim: true, maxlength: 2000 },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    previousStatus: {
      type: String,
      enum: ["active", "pending", "banned"],
      required: true,
    },
    newStatus: {
      type: String,
      enum: ["active", "pending", "banned"],
      required: true,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("ModerationAction", moderationActionSchema);
