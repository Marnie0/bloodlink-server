const mongoose = require("mongoose");
const User = require("../../../models/user.model.js");
const Hospital = require("../../../models/hospital.model.js");
const ModerationAction = require("../../../models/moderation_action.model.js");

const unban_user = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { note } = req.body || {};
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid user ID", data: null });
    }
    if (
      typeof note !== "string" ||
      note.trim().length < 5 ||
      note.trim().length > 2000
    ) {
      return res.status(400).json({
        status: 400,
        message: "Unban reason must be between 5 and 2000 characters",
        data: null,
      });
    }

    const session = await mongoose.startSession();
    let user;
    try {
      await session.withTransaction(async () => {
        user = await User.findById(id).session(session);
        if (!user) {
          const error = new Error("User not found");
          error.status = 404;
          throw error;
        }
        if (user.roles.includes("admin")) {
          const error = new Error("Admin accounts cannot be moderated here");
          error.status = 403;
          throw error;
        }
        if (user.status !== "banned") {
          const error = new Error("Account is not banned");
          error.status = 409;
          throw error;
        }

        // Restore the state before the ban. Hospitals must still be approved.
        const lastBan = await ModerationAction.findOne({
          userId: id,
          action: "ban",
        })
          .sort({ createdAt: -1, _id: -1 })
          .session(session);
        user.status =
          lastBan && lastBan.previousStatus === "pending"
            ? "pending"
            : "active";
        if (user.roles.includes("hospital")) {
          const approved = await Hospital.exists({
            ownerId: id,
            status: "approved",
          }).session(session);
          user.status = approved ? "active" : "pending";
        }
        user.moderationNote = note.trim();
        user.moderatedBy = req.user._id;
        user.moderatedAt = new Date();
        await user.save({ session });

        // Record unban separately. Never change the old report.
        const action = new ModerationAction({
          userId: user._id,
          action: "unban",
          note: note.trim(),
          reviewedBy: req.user._id,
          previousStatus: "banned",
          newStatus: user.status,
        });
        await action.save({ session });
      });
    } finally {
      await session.endSession();
    }

    return res.status(200).json({
      status: 200,
      message: "Account ban removed successfully",
      data: {
        id: user._id,
        name: user.name,
        status: user.status,
        moderationNote: user.moderationNote,
        moderatedAt: user.moderatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = unban_user;
