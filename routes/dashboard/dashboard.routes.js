const express = require("express");
const router = express.Router();
const authenticate = require("../../middleware/authentication.middleware");
const authorize = require("../../middleware/authorization.middleware");
const overview = require("../../controllers/dashboard/overview.controller");
const users = require("../../controllers/dashboard/user.controller");
const requests = require("../../controllers/dashboard/request.controller");
const hospitals = require("../../controllers/dashboard/hospital.controller");
const papers = require("../../controllers/dashboard/paper.controller");
const reports = require("../../controllers/dashboard/report.controller");

router.use(authenticate, authorize("admin"));

router.get("/overview", overview);
router.get("/bans", users.getBans);
router.patch("/users/:id/ban", users.ban);
router.patch("/users/:id/unban", users.unban);

router.get("/requests", requests.getAll);
router.get("/requests/:id", requests.getOne);
router.post("/requests", requests.create);
router.patch("/requests/:id", requests.update);
router.delete("/requests/:id", requests.remove);

router.get("/hospitals", hospitals.getAll);
router.get("/hospitals/:id", hospitals.getOne);
router.post("/hospitals", hospitals.create);
router.patch("/hospitals/:id", hospitals.update);
router.delete("/hospitals/:id", hospitals.remove);

router.get("/papers", papers.getAll);
router.get("/papers/:id", papers.getOne);
router.post("/papers", papers.create);
router.patch("/papers/:id", papers.update);
router.delete("/papers/:id", papers.remove);

router.get("/reports", reports.getAll);
router.get("/reports/:id", reports.getOne);
router.post("/reports", reports.create);
router.patch("/reports/:id", reports.update);
router.delete("/reports/:id", reports.remove);

module.exports = router;
