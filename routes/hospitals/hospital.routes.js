const express = require("express");
const rateLimit = require("express-rate-limit");
const get_hospitals = require("../../controllers/hospitals/get_hospitals.controller");
const apply_hospital = require("../../controllers/hospital_portal/apply_hospital.controller");
const hospitalLetterUpload = require("../../middleware/hospital_letter_upload.middleware");

const router = express.Router();

// Public form, so it is rate limited like login
const applyLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { status: 429, message: "Too many applications, try again later", data: null },
});

router.get("/", get_hospitals);
router.post("/applications", applyLimiter, hospitalLetterUpload, apply_hospital);

module.exports = router;