const mongoose = require("mongoose");
const Paper = require("../../../models/paper.model.js");
const { viewableUrl } = require("../../../services/certificate.service");

const get_single_paper = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        status: 400,
        message: "Invalid Paper ID",
        data: null,
      });
    }

    const paper = await Paper.findById(id)
      .populate("owner", "name")
      .populate("hospital", "name");

    if (!paper) {
      return res.status(404).json({
        status: 404,
        message: "Paper not found",
        data: null,
      });
    }

    return res.status(200).json({
      status: 200,
      message: "Paper retrieved successfully",
      data: { ...paper.toJSON(), documentUrl: viewableUrl(paper) },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = get_single_paper;
