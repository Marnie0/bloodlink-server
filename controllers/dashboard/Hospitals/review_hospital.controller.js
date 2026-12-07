const mongoose = require("mongoose");
const Hospital = require("../../../models/hospital.model.js");
const User = require("../../../models/user.model.js");

const review_hospital = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body || {};
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid hospital ID", data: null });
    }
    if (!["approved", "rejected"].includes(status)) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid review status", data: null });
    }
    if (
      typeof note !== "string" ||
      note.trim().length < 5 ||
      note.trim().length > 2000
    ) {
      return res
        .status(400)
        .json({
          status: 400,
          message: "Review note must be between 5 and 2000 characters",
          data: null,
        });
    }

    const session = await mongoose.startSession();
    let hospital;
    let owner;
    try {
      await session.withTransaction(async () => {
        hospital = await Hospital.findById(id).session(session);
        if (!hospital) {
          const error = new Error("Hospital not found");
          error.status = 404;
          throw error;
        }
        if (hospital.status !== "pending") {
          const error = new Error("Hospital has already been reviewed");
          error.status = 409;
          throw error;
        }

        hospital.status = status;
        hospital.note = note.trim();
        hospital.reviewedBy = req.user._id;
        hospital.reviewedAt = new Date();
        await hospital.save({ session });

        // If the account is invalid, the hospital update is rolled back.
        owner = await User.findById(hospital.ownerId).session(session);
        if (
          !owner ||
          !owner.roles.includes("hospital") ||
          owner.roles.includes("admin")
        ) {
          const error = new Error("Invalid hospital owner account");
          error.status = 409;
          throw error;
        }
        if (owner.status !== "pending") {
          const error = new Error("Hospital owner account is not pending");
          error.status = 409;
          throw error;
        }
        // Conditional write prevents accidentally activating a concurrently banned account.
        const result = await User.updateOne(
          { _id: owner._id, status: "pending", roles: "hospital" },
          { $set: { status: status === "approved" ? "active" : "pending" } },
          { session, runValidators: true },
        );
        if (result.matchedCount !== 1) {
          const error = new Error("Hospital owner changed during review");
          error.status = 409;
          throw error;
        }
        owner.status = status === "approved" ? "active" : "pending";
      });
    } finally {
      await session.endSession();
    }

    const data = hospital.toJSON();
    data.ownerId = {
      id: owner._id,
      name: owner.name,
      status: owner.status,
      roles: owner.roles,
    };
    return res
      .status(200)
      .json({ status: 200, message: "Hospital reviewed successfully", data });
  } catch (error) {
    next(error);
  }
};

module.exports = review_hospital;
