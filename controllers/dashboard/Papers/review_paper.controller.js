const mongoose = require("mongoose");
const Paper = require("../../../models/paper.model.js");
const Request = require("../../../models/request.model.js");

const review_paper = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, reviewNote } = req.body || {};

    // Validation
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        status: 400,
        message: "Invalid Paper ID",
        data: null,
      });
    }

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({
        status: 400,
        message: "Invalid review status",
        data: null,
      });
    }

    if (
      typeof reviewNote !== "string" ||
      reviewNote.trim().length < 5 ||
      reviewNote.trim().length > 2000
    ) {
      return res.status(400).json({
        status: 400,
        message: "Review note must be between 5 and 2000 characters",
        data: null,
      });
    }

    // Start Transaction
    const session = await mongoose.startSession();

    let paper;

    try {
      await session.withTransaction(async () => {
        // Find Paper
        paper = await Paper.findById(id).session(session);

        if (!paper) {
          const error = new Error("Paper not found");
          error.status = 404;
          throw error;
        }

        if (paper.status !== "pending") {
          const error = new Error("Paper has already been reviewed");
          error.status = 409;
          throw error;
        }

        // Update Paper
        paper.status = status;
        paper.reviewNote = reviewNote.trim();
        paper.reviewedBy = req.user._id;
        paper.reviewedAt = new Date();

        await paper.save({ session });

        // Update linked Blood Request
        if (paper.documentType === "blood_request") {
          const request = await Request.findById(paper.request).session(
            session,
          );

          if (!request) {
            const error = new Error("Linked blood request not found");
            error.status = 409;
            throw error;
          }

          if (request.status !== "pending") {
            const error = new Error("Blood request is not pending");
            error.status = 409;
            throw error;
          }

          if (
            !request.requesterId.equals(paper.owner) ||
            !request.hospitalId.equals(paper.hospital)
          ) {
            const error = new Error("Paper and request do not match");
            error.status = 409;
            throw error;
          }

          request.status = status;
          // reviewed by our team (not the hospital): the donor list shows "ورقة تبدو سليمة"
          if (status === "approved") request.trust = "looks_valid";
          request.note = reviewNote.trim();
          request.reviewedBy = req.user._id;
          request.reviewedAt = paper.reviewedAt;

          await request.save({ session });
        }
      });
    } finally {
      await session.endSession();
    }

    return res.status(200).json({
      status: 200,
      message: "Paper reviewed successfully",
      data: paper,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = review_paper;
