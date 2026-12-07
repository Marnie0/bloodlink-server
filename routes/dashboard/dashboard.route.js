const express = require("express");
const get_all_papers = require("../../controllers/dashboard/Papers/get_all_papers.controller.js");
const router = express.Router();
const authenticate = require("../../middleware/authentication.middleware.js");
const authorize = require("../../middleware/authorization.middleware.js");
const get_single_paper = require("../../controllers/dashboard/Papers/get_single_paper.controller.js");
const reviewPaper = require("../../controllers/dashboard/Papers/review_paper.controller.js");
const get_all_reports = require("../../controllers/dashboard/Reports & banned/get_all_reports.controller.js");
const get_single_report = require("../../controllers/dashboard/Reports & banned/get_single_report.controller.js");
const review_report = require("../../controllers/dashboard/Reports & banned/review_report.controller.js");
const get_banned_users = require("../../controllers/dashboard/Reports & banned/get_banned_users.controller.js");
const unban_user = require("../../controllers/dashboard/Reports & banned/unban_user.controller.js");
const get_all_hospitals = require("../../controllers/dashboard/Hospitals/get_all_hospitals.controller.js");
const get_single_hospital = require("../../controllers/dashboard/Hospitals/get_single_hospital.controller.js");
const review_hospital = require("../../controllers/dashboard/Hospitals/review_hospital.controller.js");
const get_overview = require("../../controllers/dashboard/Overview/get_overview.controller.js");

//paper

router.use(authenticate, authorize("admin"));
router.get("/papers", get_all_papers);
router.get("/papers/:id", get_single_paper);
router.patch("/papers/:id", reviewPaper);

// reports

router.get("/reports", get_all_reports);
router.get("/reports/:id", get_single_report);
router.patch("/reports/:id", review_report);
router.get("/bans", get_banned_users);
router.patch("/users/:id/unban", unban_user);

//hospital

router.get("/hospitals", get_all_hospitals);
router.get("/hospitals/:id", get_single_hospital);
router.patch("/hospitals/:id", review_hospital);

//overview

router.get("/overview", get_overview);

module.exports = router;
