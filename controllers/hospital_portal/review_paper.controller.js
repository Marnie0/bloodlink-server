const mongoose = require("mongoose");
const Paper = require("../../models/paper.model");
const Request = require("../../models/request.model");
const notify = require("../../services/notification.service");

const fail = (status, message) => Object.assign(new Error(message), { status });

// PATCH /api/hospital/papers/:id/confirm and /reject { reason }
// The hospital confirms (or rejects) a paper it issued (FR-07). A confirmed request paper
// publishes the request with the "verified" badge. Same steps as the admin review
// (controllers/dashboard/Papers/review_paper.controller.js), but only for this hospital's papers.
const review_paper = (decision) => async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ status: 400, message: "Invalid paper ID", data: null });
  }

  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  if (reason.length > 500) {
    return res.status(400).json({ status: 400, message: "Reason must be at most 500 characters", data: null });
  }

  let paper;
  let request = null;
  const session = await mongoose.startSession();
  try {
    // Paper and request change together or not at all
    await session.withTransaction(async () => {
      // Another hospital's paper answers like a missing one
      paper = await Paper.findOne({ _id: id, hospital: req.hospital._id }).session(session);
      if (!paper) throw fail(404, "Paper not found");
      if (paper.status !== "pending") throw fail(409, "Paper has already been reviewed");

      paper.status = decision;
      paper.reviewReason = decision === "rejected" ? reason : "";
      paper.reviewedBy = req.user._id;
      paper.reviewedAt = new Date();
      await paper.save({ session });

      if (paper.documentType === "blood_request") {
        request = await Request.findById(paper.request).session(session);
        if (!request) throw fail(409, "Linked blood request not found");
        if (request.status !== "pending") throw fail(409, "Blood request is not pending");
        if (!request.requesterId.equals(paper.owner) || !request.hospitalId?.equals(paper.hospital)) {
          throw fail(409, "Paper and request do not match");
        }

        request.status = decision;
        if (decision === "approved") request.trust = "verified";
        if (reason) request.note = reason;
        request.reviewedBy = req.user._id;
        request.reviewedAt = paper.reviewedAt;
        await request.save({ session });
      }
    });
  } finally {
    await session.endSession();
  }

  // Tell the owner, after the change is saved
  const isRequest = paper.documentType === "blood_request";
  const link = isRequest ? `/requests/${request.referenceCode}` : "/donor/certificate";
  const text =
    decision === "approved"
      ? isRequest
        ? "أكّد المستشفى ورقة طلبك، وأصبح طلبك موثّقاً وظاهراً للمتبرعين."
        : "أكّد المستشفى شهادة فصيلتك."
      : `لم يؤكد المستشفى الورقة، ارفع ورقة صحيحة.${reason ? ` السبب: ${reason}` : ""}`;
  await notify(paper.owner, text.slice(0, 300), link);

  const remainingCount = await Paper.countDocuments({ hospital: req.hospital._id, status: "pending" });

  res.status(200).json({
    status: 200,
    message: decision === "approved" ? "Paper confirmed" : "Paper rejected",
    data: { id: paper._id, status: paper.status, remainingCount },
  });
};

module.exports = review_paper;
