const express = require("express");
const add_donation = require("../../controllers/donations/add_donation.controller.js");
const update_donation = require("../../controllers/donations/update_donation.controller.js");
const remove_donation = require("../../controllers/donations/remove_donation.controller.js");
const empty_donations = require("../../controllers/donations/empty_donations.controller.js");
const authenticate = require("../../middleware/authentication.middleware.js");
const authorize = require("../../middleware/authorization.middleware.js");

const router = express.Router();

router.post("/", authenticate, authorize("donor"), add_donation);
router.patch("/:id", authenticate, update_donation);
router.delete("/:id", authenticate, remove_donation);
router.delete("/", empty_donations);

module.exports = router;
