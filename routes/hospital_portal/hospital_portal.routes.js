const express = require("express");
const authenticate = require("../../middleware/authentication.middleware");
const partnerHospital = require("../../middleware/partner_hospital.middleware");
const get_today = require("../../controllers/hospital_portal/get_today.controller");
const scan_checkin = require("../../controllers/hospital_portal/scan_checkin.controller");
const record_outcome = require("../../controllers/hospital_portal/record_outcome.controller");
const get_pending_papers = require("../../controllers/hospital_portal/get_pending_papers.controller");
const review_paper = require("../../controllers/hospital_portal/review_paper.controller");

const router = express.Router();

// Every route here: logged in, and the owner of an approved partner hospital
router.use(authenticate, partnerHospital);

router.get("/today", get_today);
router.post("/checkins/scan", scan_checkin);
router.post("/checkins/:code/outcome", record_outcome);
router.get("/papers", get_pending_papers);
router.patch("/papers/:id/confirm", review_paper("approved"));
router.patch("/papers/:id/reject", review_paper("rejected"));

module.exports = router;
