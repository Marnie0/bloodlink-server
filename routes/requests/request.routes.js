const express = require("express");
const authenticate = require("../../middleware/authentication.middleware");
const get_all_requests = require("../../controllers/requests/get_all_requests.controller");
const get_my_requests = require("../../controllers/requests/get_my_requests.controller");
const get_single_request = require("../../controllers/requests/get_single_request.controller");

const router = express.Router();

router.get("/", get_all_requests);
// Before '/:id', otherwise Express reads "mine" as an id
router.get("/mine", authenticate, get_my_requests);
router.get("/:id", authenticate, get_single_request);

module.exports = router;
