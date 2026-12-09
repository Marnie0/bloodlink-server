const mongoose = require("mongoose");
const Counter = require("./counter.model.js");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    memberCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: /^01[0125]\d{8}$/,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    roles: {
      type: [String],
      enum: ["donor", "requester", "hospital", "admin"],
      validate: {
        validator: (roles) => roles.length > 0,
        message: "At least one role is required",
      },
    },
    bloodType: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
      required: function () {
        return this.roles.includes("donor");
      },
    },
    governorate: {
      type: String,
      required: true,
    },
    area: {
      type: String,
      required: true,
    },
    location: {
      type: {
        type: String,
        enum: ["Point"],
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },
    termsAcceptedAt: {
      type: Date,
      required: true,
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    available: {
      // تحديد إذا كان المتبرع متاح لاستقبال طلبات التبرع
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ["active", "pending", "banned"],
      default: "active",
    },
    // Set only by the admin moderation endpoints, never from registration data.
    moderationNote: { type: String, trim: true, maxlength: 2000 },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    moderatedAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        return ret;
      },
    },
  },
);

userSchema.pre("validate", async function () {
  if (this.isNew && !this.memberCode) {
    const year = new Date().getFullYear();
    const n = await Counter.next(`member-${year}`);
    this.memberCode = `MB-${year}-${String(n).padStart(6, "0")}`;
  }
});

userSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("User", userSchema);
