const mongoose = require("mongoose");
const Hospital = require("../../../models/hospital.model.js");
require("../../../models/user.model.js");

const get_single_hospital = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid hospital ID", data: null });
    }
    const hospital = await Hospital.findById(id)
      .populate("ownerId", "name status roles")
      .populate("reviewedBy", "name");
    if (!hospital) {
      return res
        .status(404)
        .json({ status: 404, message: "Hospital not found", data: null });
    }
    return res
      .status(200)
      .json({
        status: 200,
        message: "Hospital retrieved successfully",
        data: hospital,
      });
  } catch (error) {
    next(error);
  }
};

module.exports = get_single_hospital;
