const mongoose = require("mongoose");

const paperSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
    },

    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Request",
    },

    referenceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    documentType: {
      type: String,
      required: true,
      enum: ["blood_request", "blood_certificate"],
    },

    documentUrl: {
      type: String,
      required: true,
      trim: true,
    },

    bloodType: {
      type: String,
      required: true,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    },

    isUrgent: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },

    reviewReason: {
      type: String,
      trim: true,
      default: "",
    },

    reviewNote: {
      type: String,
      trim: true,
      default: "",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    reviewedAt: {
      type: Date,
    }, // تاريخ شهادة فصيلة الدم
    certificateDate: {
      type: Date,
    },

    // موافقة المتبرع على الفحص الآلي
    aiConsent: {
      type: Boolean,
    },

    // مصدر فصيلة الدم
    bloodTypeSource: {
      type: String,
      enum: ["declared", "extracted"],
    },

    // هل المتبرع طلب مراجعة الشهادة يدوياً
    manualReviewRequested: {
      type: Boolean,
      default: false,
    },

    // تاريخ طلب المراجعة اليدوية
    manualReviewRequestedAt: {
      type: Date,
    },

    // بيانات الشهادة على Cloudinary
    documentPublicId: {
      type: String,
    },

    documentResourceType: {
      type: String,
    },

    documentFormat: {
      type: String,
    },
  },
  {
    timestamps: true,
  },
);

const Paper = mongoose.model("Paper", paperSchema);

module.exports = Paper;
