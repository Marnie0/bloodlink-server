const express = require("express");
const get_hospitals = require("../../controllers/hospitals/get_hospitals.controller");

const router = express.Router();

router.get("/", get_hospitals);

module.exports = router;