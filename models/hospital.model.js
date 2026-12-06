const mongoose = require("mongoose");
const Counter = require("./counter.model.js");

// Contact details and documents are only required for hospitals that have an owner account
// (they applied to become partners). Listed-only hospitals don't have them.
function requiredForPartners() {
  return Boolean(this.ownerId);
}

// On-site directions for partner hospitals: "ادخل من البوابة رقم ٢" etc.
const arrivalStepSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    text: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false },
);

const hospitalSchema = new mongoose.Schema(
  {
    referenceCode: {
      type: String,
      unique: true,
      sparse: true,
      immutable: true,
    },
    // CHANGED: optional + sparse. Listed-only hospitals have no owner account.
    // Never save null here, leave the field out.
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      sparse: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    governorate: { type: String, required: true, trim: true, maxlength: 100 },
    area: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      default: function () {
        return this.governorate;
      },
    },
    address: { type: String, required: true, trim: true, maxlength: 500 },

    // CHANGED: required only when ownerId exists
    contact: {
      type: String,
      required: requiredForPartners,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: requiredForPartners,
      trim: true,
      lowercase: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      maxlength: 254,
    },
    phone: {
      type: String,
      required: requiredForPartners,
      trim: true,
      match: /^01[0125]\d{8}$/,
    },
    license: {
      type: String,
      required: requiredForPartners,
      unique: true,
      sparse: true, // CHANGED: so several listed hospitals without a license don't collide
      trim: true,
      maxlength: 100,
    },
    documentUrl: {
      type: String,
      required: requiredForPartners,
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

    // Application review (partner applicants), or "approved" for listed hospitals
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: function () {
        return this.ownerId ? "pending" : "approved";
      },
    },
    note: { type: String, trim: true, maxlength: 2000 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,

    // ---- NEW ----
    // Computed in the pre-validate hook below. Never set it from a request body.
    partner: { type: Boolean, default: false },

    bloodBank: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "المبنى ب · الدور الأرضي",
    }, // "المبنى ب · الدور الأرضي"
    hours: {
      open: { type: String, match: /^\d{2}:\d{2}$/, default: "09:00" }, // "09:00"
      close: { type: String, match: /^\d{2}:\d{2}$/, default: "21:00" }, // "21:00"
    },
    arrivalSteps: {
      type: [arrivalStepSchema],
      default: [
        { title: "ادخل من البوابة الرئيسية", text: "اسأل الأمن عن بنك الدم." },
        { title: "اتجه إلى بنك الدم", text: "اتبع اللافتات الحمراء." },
        {
          title: "اعرض رقم الموعد وبطاقة الرقم القومي",
          text: "يسجّل الموظف وصولك.",
        },
        {
          title: "الفريق الطبي يفحصك ويقرر",
          text: "قد يُؤجَّل التبرع لأسباب طبية، وهذا طبيعي.",
        },
      ],
      validate: {
        validator: (steps) => steps.length <= 6,
        message: "At most 6 arrival steps",
      },
    },
    // GeoJSON, same shape as User.location. Coordinates are [lng, lat].
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: [31.2357, 30.0444],
        validate: {
          validator: (c) =>
            c === undefined ||
            (c.length === 2 && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90),
          message: "location.coordinates must be [lng, lat]",
        },
      },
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

// partner = has an owner account AND the admin approved it
hospitalSchema.pre("validate", async function () {
  if (this.isNew && !this.referenceCode) {
    const n = await Counter.next("hospital");
    this.referenceCode = `HP-${String(n).padStart(4, "0")}`; // HP-0001
  }
  this.partner = Boolean(this.ownerId) && this.status === "approved";
});

hospitalSchema.index({ status: 1, createdAt: -1 });
hospitalSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Hospital", hospitalSchema);
