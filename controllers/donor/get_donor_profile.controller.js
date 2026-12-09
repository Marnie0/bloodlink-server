const Paper = require("../../models/paper.model");
const Donation = require("../../models/donation.model");
const {
  REST_PERIOD_DAYS,
  getPoint,
} = require("../../services/donor_matching.service");

// GET /api/donor/profile

const get_donor_profile = async (req, res) => {
  const user = req.user;

  // 4 queries مالهمش علاقة ببعض، فبنشغلهم مع بعض بـ Promise.all عشان أسرع
  const [certificates, donationsCount, lastDonation, hospitalDonation] =
    await Promise.all([
      // كل شهادات المتبرع، الأحدث الأول، ومعاها المستشفى اللي أصدرها
      Paper.find({ owner: user._id, documentType: "blood_certificate" })
        .sort({ createdAt: -1 })
        .populate("hospital", "name area partner ownerId"),

      // عدد التبرعات اللي تمت فعلاً (مش pledged ولا cancelled ولا deferred)
      Donation.countDocuments({ donorId: user._id, status: "donated" }),

      // آخر تبرع تم
      Donation.findOne({ donorId: user._id, status: "donated" }).sort({
        confirmedAt: -1,
      }),

      // هل في تبرع سجّله مستشفى شريك بنفسه؟ (record_outcome عند مروان)
      Donation.findOne({
        donorId: user._id,
        status: "donated",
        confirmedBy: "hospital",
      }),
    ]);

  // الشهادة اللي بتحدد علامة الثقة: أحدث شهادة اتقبلت، لو مفيش أحدث واحدة مستنية، لو مفيش أحدث واحدة خالص
  const certificate =
    certificates.find((paper) => paper.status === "approved") ??
    certificates.find((paper) => paper.status === "pending") ??
    certificates[0] ??
    null;

  // علامة الثقة (trust) بنفس معاني الـ TrustBadge في الفرونت:
  // verified     = المستشفى الشريك أكّد الشهادة (FR-07) أو سجّل تبرع حقيقي للمتبرع
  // looks_valid  = الأدمن راجع الشهادة ووافق (مراجعة بشرية، مش فحص AI)
  // pending      = الشهادة مستنية المستشفى الشريك
  // needs_review = الشهادة من مستشفى غير شريك ومستنية الأدمن (مفيش فحص آلي)
  // null         = مفيش شهادة، أو كلها اترفضت
  let trust = null;
  if (hospitalDonation) {
    trust = "verified";
  } else if (certificate?.status === "approved") {
    // مين وافق؟ لو اللي وافق هو صاحب حساب المستشفى اللي أصدرها يبقى المستشفى نفسه أكّد
    const approvedByHospital =
      String(certificate.reviewedBy) === String(certificate.hospital?.ownerId);
    trust = approvedByHospital ? "verified" : "looks_valid";
  } else if (certificate?.status === "pending") {
    trust = certificate.hospital?.partner ? "pending" : "needs_review";
  }

  // تاريخ آخر تبرع، وأول يوم مقترح للتبرع الجاي (آخر تبرع + 56 يوم)
  // ده اقتراح بس، القرار الطبي للمستشفى دايماً
  let lastDonationDate = null;
  let eligibleFrom = null;
  if (lastDonation) {
    const nextDate = new Date(
      lastDonation.confirmedAt.getTime() +
        REST_PERIOD_DAYS * 24 * 60 * 60 * 1000,
    );
    // en-CA بيطلع التاريخ بالشكل 2026-06-12، وبتوقيت مصر عشان اليوم مايبقاش غلط بالليل
    lastDonationDate = lastDonation.confirmedAt.toLocaleDateString("en-CA", {
      timeZone: "Africa/Cairo",
    });
    eligibleFrom = nextDate.toLocaleDateString("en-CA", {
      timeZone: "Africa/Cairo",
    });
  }

  // موقع المتبرع لو متسجل (لو مش متسجل بيرجع null، ومش بنخترع مكان)
  const point = getPoint(user.location);

  res.status(200).json({
    status: 200,
    message: "Donor profile",
    data: {
      id: user.memberCode, // الرقم اللي بيظهر في الكارت: MB-2026-000123
      name: user.name,
      bloodType: user.bloodType,
      trust,
      certificateHospital: certificate?.hospital?.name ?? null,
      certificate: certificate
        ? {
            id: certificate._id,
            status: certificate.status, // حالة المراجعة في الداتابيز: pending / approved / rejected
            manualReviewRequested: certificate.manualReviewRequested,
          }
        : null,
      donations: donationsCount,
      lastDonation: lastDonationDate,
      eligibleFrom,
      available: user.available, // الحسابات القديمة اللي مفيهاش الحقل Mongoose بيقراها true (الـ default)
      area: {
        name: user.area,
        lat: point?.lat ?? null,
        lng: point?.lng ?? null,
      },
    },
  });
};

module.exports = get_donor_profile;
