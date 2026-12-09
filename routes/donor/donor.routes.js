const express = require("express");
const rateLimit = require("express-rate-limit");
const authenticate = require("../../middleware/authentication.middleware");
const authorize = require("../../middleware/authorization.middleware");
const donorCertificateUpload = require("../../middleware/donor_upload.middleware");
const {
  validateAvailability,
  validateRequestsFilter,
  validateCertificateForm,
  validateManualReview,
} = require("../../middleware/donor_validation.middleware");
const get_donor_profile = require("../../controllers/donor/get_donor_profile.controller");
const update_availability = require("../../controllers/donor/update_availability.controller");
const get_nearby_requests = require("../../controllers/donor/get_nearby_requests.controller");
const get_donor_hospitals = require("../../controllers/donor/get_donor_hospitals.controller");
const upload_certificate = require("../../controllers/donor/upload_certificate.controller");
const request_manual_review = require("../../controllers/donor/request_manual_review.controller");
const get_donation_history = require("../../controllers/donor/get_donation_history.controller");

const router = express.Router();

// حد أقصى لرفع الشهادات: 20 مرة في الساعة لكل جهاز (NFR-05)، بنفس طريقة loginLimiter في auth.routes.js
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { status: 429, message: "Too many uploads, try again later", data: null },
});

// كل الراوتس هنا: لازم يكون عامل login (authenticate) وعنده دور donor (authorize)
router.use(authenticate, authorize("donor"));

router.get("/profile", get_donor_profile);
router.patch("/availability", validateAvailability, update_availability);
router.get("/requests", validateRequestsFilter, get_nearby_requests);
router.get("/hospitals", get_donor_hospitals);
// الترتيب مهم: الأول الـ limiter، بعدين multer يقرا الملف والحقول، بعدين نفحص الحقول، بعدين الكنترولر
router.post("/certificate", uploadLimiter, donorCertificateUpload, validateCertificateForm, upload_certificate);
router.post("/certificate/manual-review", validateManualReview, request_manual_review);
router.get("/history", get_donation_history);

module.exports = router;
