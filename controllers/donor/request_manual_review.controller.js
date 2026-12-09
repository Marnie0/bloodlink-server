const Paper = require("../../models/paper.model");
const User = require("../../models/user.model");
const notify = require("../../services/notification.service");

// POST /api/donor/certificate/manual-review  —  body: { paperId }  (US-17)

const request_manual_review = async (req, res) => {
  const { paperId } = req.body; // validateManualReview اتأكد إنه ID صحيح

  // owner: req.user._id = لازم تكون شهادة المتبرع ده. شهادة حد تاني بترد 404 كأنها مش موجودة
  const paper = await Paper.findOne({
    _id: paperId,
    owner: req.user._id,
    documentType: "blood_certificate",
  });
  if (!paper) {
    return res
      .status(404)
      .json({ status: 404, message: "Certificate not found", data: null });
  }

  // اتراجعت خلاص (approved أو rejected): مش هنرجعها pending
  if (paper.status !== "pending") {
    return res
      .status(409)
      .json({
        status: 409,
        message: "This certificate has already been reviewed",
        data: null,
      });
  }

  // طلبها قبل كده: نرد بنفس النتيجة من غير ما نكرر حاجة
  if (paper.manualReviewRequested) {
    return res.status(200).json({
      status: 200,
      message: "Manual review already requested",
      data: {
        paperId: paper._id,
        manualReviewRequested: true,
        manualReviewRequestedAt: paper.manualReviewRequestedAt,
      },
    });
  }

  // نحفظ الطلب على نفس الـ Paper (مش بنعمل record جديد)
  paper.manualReviewRequested = true;
  paper.manualReviewRequestedAt = new Date();
  await paper.save();

  // نبلّغ كل الأدمنز النشطين بالـ notification service الموجودة
  const admins = await User.find({ roles: "admin", status: "active" }).select(
    "_id",
  );
  for (const admin of admins) {
    await notify(
      admin._id,
      `طلب مراجعة يدوية لشهادة فصيلة ${paper.referenceNumber}`,
      "/admin/papers",
    );
  }

  res.status(200).json({
    status: 200,
    message: "Manual review requested",
    data: {
      paperId: paper._id,
      manualReviewRequested: true,
      manualReviewRequestedAt: paper.manualReviewRequestedAt,
    },
  });
};

module.exports = request_manual_review;
