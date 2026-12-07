const express = require("express");
const get_public_stats = require("../../controllers/stats/get_public_stats.controller");

const router = express.Router();

router.get("/public", get_public_stats);

module.exports = router;