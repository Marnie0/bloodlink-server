const mongoose = require("mongoose");

// الملف ده فيه فحص البيانات اللي جاية من الفرونت قبل ما توصل للكنترولر.
// كل فانكشن بتفحص endpoint واحد: لو في حاجة غلط بترد 400 على طول، ولو تمام بتنادي next().
// نفس شكل الرد اللي بيستخدمه الفريق كله: { status, message, data: null }

const badRequest = (res, message) => res.status(400).json({ status: 400, message, data: null });

// الفلاتر اللي صفحة الطلبات بتبعتها (FilterChips)
const REQUEST_FILTERS = ["all", "urgent", "verified", "lt5km", "today"];

// PATCH /api/donor/availability  —  body: { available: true }
const validateAvailability = (req, res, next) => {
  // لازم true أو false حقيقيين، مش النص "true"
  if (typeof req.body?.available !== "boolean") {
    return badRequest(res, "available must be true or false");
  }
  next();
};

// GET /api/donor/requests?filter=urgent
const validateRequestsFilter = (req, res, next) => {
  const filter = req.query.filter ?? "all"; // لو مفيش فلتر يبقى "all"
  if (!REQUEST_FILTERS.includes(filter)) {
    return badRequest(res, "filter must be one of: all, urgent, verified, lt5km, today");
  }
  next();
};

// POST /api/donor/certificate  —  الحقول النصية اللي جاية مع الملف: hospitalId, date, aiConsent
// بيشتغل بعد donor_upload.middleware، لأن multer هو اللي بيقرا الحقول دي من الفورم
const validateCertificateForm = (req, res, next) => {
  const { hospitalId, date, aiConsent } = req.body || {};

  // نفس الفحص اللي زمايلنا بيعملوه على الـ IDs
  if (!mongoose.isValidObjectId(hospitalId)) {
    return badRequest(res, "hospitalId is not valid");
  }

  // التاريخ لازم يكون بالشكل ده: 2026-10-02
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return badRequest(res, "date must be in YYYY-MM-DD format");
  }

  // نتأكد إنه يوم موجود فعلاً (مثلاً 2026-02-30 مش موجود)
  // new Date بيحول اليوم الغلط ليوم تاني، فبنرجّعه نص ونقارن
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return badRequest(res, "date is not a real day");
  }

  // ماينفعش الشهادة تكون من المستقبل. "النهارده" بتوقيت مصر (en-CA بيطلع الشكل YYYY-MM-DD)
  const todayInCairo = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  if (date > todayInCairo) {
    return badRequest(res, "Certificate date cannot be in the future");
  }

  // الفورم بيبعت كل حاجة نصوص، فالموافقة بتيجي "true" أو "false"
  if (aiConsent !== "true" && aiConsent !== "false") {
    return badRequest(res, "aiConsent must be true or false");
  }

  next();
};

// POST /api/donor/certificate/manual-review  —  body: { paperId }
const validateManualReview = (req, res, next) => {
  // isValidObjectId كمان بيمنع حد يبعت object زي { "$ne": null } بدل الـ ID
  if (!mongoose.isValidObjectId(req.body?.paperId)) {
    return badRequest(res, "paperId is not valid");
  }
  next();
};

module.exports = {
  validateAvailability,
  validateRequestsFilter,
  validateCertificateForm,
  validateManualReview,
};
