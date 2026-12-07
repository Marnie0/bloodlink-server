const mongoose = require("mongoose");
const Report = require("../../../models/report.model.js");
require("../../../models/user.model.js");
require("../../../models/request.model.js");

const get_single_report = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid report ID", data: null });
    }

    const report = await Report.findById(id)
      .populate("userId", "name status")
      .populate("reporterId", "name")
      .populate("requestId", "referenceCode")
      .populate("reviewedBy", "name");

    if (!report) {
      return res
        .status(404)
        .json({ status: 404, message: "Report not found", data: null });
    }
    return res.status(200).json({
      status: 200,
      message: "Report retrieved successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = get_single_report;
