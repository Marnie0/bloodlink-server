const express = require("express");
const rateLimit = require("express-rate-limit");
const authenticate = require("../../middleware/authentication.middleware.js");
const get_all_requests = require("../../controllers/requests/get_all_requests.controller.js");
const get_my_requests = require("../../controllers/requests/get_my_requests.controller.js");
const get_single_request = require("../../controllers/requests/get_single_request.controller.js");
const get_request_status = require("../../controllers/requests/get_request_status.controller.js");
const get_request_donations = require("../../controllers/requests/get_request_donations.controller.js");
const upload = require('../../middleware/upload.middleware');
const create_request = require('../../controllers/requests/create_request.controller');

const router = express.Router();

const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    status: 429,
    message: "Too many requests, please try again later",
    data: null,
  },
});

router.get("/", get_all_requests);
// Before '/:id', otherwise Express reads "mine" as an id
router.get("/mine", authenticate, get_my_requests);
router.get("/:ref/status", lookupLimiter, get_request_status);
router.get("/:id/donations", authenticate, get_request_donations);
router.get("/:id", authenticate, get_single_request);
router.post('/', authenticate, upload.single('paper'), create_request);
module.exports = router;
