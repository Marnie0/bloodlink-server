const mongoose = require("mongoose");
const Report = require("../../../models/report.model.js");
const User = require("../../../models/user.model.js");
const ModerationAction = require("../../../models/moderation_action.model.js");

const review_report = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(id)) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid report ID", data: null });
    }
    if (!["dismissed", "warned", "banned"].includes(status)) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid review status", data: null });
    }
    if (
      typeof note !== "string" ||
      note.trim().length < 5 ||
      note.trim().length > 2000
    ) {
      return res.status(400).json({
        status: 400,
        message: "Review note must be between 5 and 2000 characters",
        data: null,
      });
    }

    const session = await mongoose.startSession();
    let report;
    try {
      await session.withTransaction(async () => {
        report = await Report.findById(id).session(session);
        if (!report) {
          const error = new Error("Report not found");
          error.status = 404;
          throw error;
        }
        if (report.status !== "open") {
          const error = new Error("Report has already been reviewed");
          error.status = 409;
          throw error;
        }

        report.status = status;
        report.note = note.trim();
        report.reviewedBy = req.user._id;
        report.reviewedAt = new Date();
        await report.save({ session });

        // Dismissal does not change the reported account.
        if (status === "warned" || status === "banned") {
          const user = await User.findById(report.userId).session(session);
          if (!user) {
            const error = new Error("Reported account not found");
            error.status = 409;
            throw error;
          }
          if (user.roles.includes("admin")) {
            const error = new Error("Admin accounts cannot be moderated here");
            error.status = 403;
            throw error;
          }
          if (user.status === "banned") {
            const error = new Error("Account is already banned");
            error.status = 409;
            throw error;
          }

          const previousStatus = user.status;
          if (status === "banned") user.status = "banned";
          user.moderationNote = report.note;
          user.moderatedBy = req.user._id;
          user.moderatedAt = report.reviewedAt;
          await user.save({ session });

          const action = new ModerationAction({
            userId: user._id,
            reportId: report._id,
            action: status === "banned" ? "ban" : "warn",
            note: report.note,
            reviewedBy: req.user._id,
            previousStatus,
            newStatus: user.status,
          });
          await action.save({ session });
        }
      });
    } finally {
      await session.endSession();
    }

    return res.status(200).json({
      status: 200,
      message: "Report reviewed successfully",
      data: report,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = review_report;
