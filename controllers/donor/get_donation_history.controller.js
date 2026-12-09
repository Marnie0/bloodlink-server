const Donation = require("../../models/donation.model");

// GET /api/donor/history  (FR-28)

const get_donation_history = async (req, res) => {
  const donations = await Donation.find({
    donorId: req.user._id,
    status: { $in: Donation.OUTCOMES },
  })
    .sort({ confirmedAt: -1 }) // الأحدث الأول
    .populate("requestId", "referenceCode") // رقم الطلب اللي بيتقري: BL-2026-000014
    .populate("hospitalId", "name area partner");
  // hospitalNote مش بيرجع أصلاً (select: false في الموديل) لأنه ملاحظة داخلية للمستشفى

  // نفس شكل التبرع اللي HistoryTable مستنيه
  const history = donations.map((donation) => ({
    date: (donation.confirmedAt ?? donation.updatedAt).toLocaleDateString(
      "en-CA",
      { timeZone: "Africa/Cairo" },
    ),
    // لو المستشفى أو الطلب اتمسحوا بعدين، بنعرض "—" بدل ما الصفحة تقع
    hospital: {
      name: donation.hospitalId?.name ?? "—",
      area: donation.hospitalId?.area ?? "—",
      partner: donation.hospitalId?.partner ?? false,
    },
    requestId: donation.requestId?.referenceCode ?? "—",

    confirmedBy: donation.confirmedBy,
    outcome: donation.status, // donated / deferred / no_show
  }));

  res
    .status(200)
    .json({
      status: 200,
      message: "Donation history",
      data: { donations: history },
    });
};

module.exports = get_donation_history;
