const Donation = require("../../models/donation.model");
const Paper = require("../../models/paper.model");
const { toAppointment } = require("./appointment");

// Midnight in Cairo, as a Date. The server runs in UTC (Vercel), so "today" has to be
// computed for Egypt, or the counters would reset at 2 or 3 a.m. Cairo time.
function startOfCairoDay(now = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(now); // "2026-12-07"
  const utcMidnight = new Date(`${day}T00:00:00Z`);
  const cairoClock = new Date(utcMidnight.toLocaleString("en-US", { timeZone: "Africa/Cairo" }));
  const utcClock = new Date(utcMidnight.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(utcMidnight.getTime() - (cairoClock - utcClock)); // minus Cairo's offset (+2 or +3)
}

// GET /api/hospital/today: the staff's day. Who is expected, what was recorded today,
// and how many papers wait for this hospital.
const get_today = async (req, res) => {
  const hospitalId = req.hospital._id;
  const now = new Date();

  const [waiting, closedToday, pendingPapers] = await Promise.all([
    Donation.find({ hospitalId, status: "pledged", validUntil: { $gt: now } })
      .sort({ validUntil: 1 })
      .populate("donorId", "name bloodType")
      .populate("requestId", "referenceCode bloodType"),
    Donation.find({ hospitalId, status: { $in: Donation.OUTCOMES }, confirmedAt: { $gte: startOfCairoDay(now) } })
      .sort({ confirmedAt: -1 })
      .populate("donorId", "name bloodType")
      .populate("requestId", "referenceCode bloodType"),
    Paper.countDocuments({ hospital: hospitalId, status: "pending" }),
  ]);

  const count = (status) => closedToday.filter((donation) => donation.status === status).length;

  res.status(200).json({
    status: 200,
    message: "Hospital today",
    data: {
      hospital: {
        id: req.hospital.referenceCode,
        name: req.hospital.name,
        governorate: req.hospital.governorate,
        area: req.hospital.area,
      },
      staff: { name: req.user.name },
      kpis: {
        waiting: waiting.length,
        donated: count("donated"),
        deferred: count("deferred"),
        noShow: count("no_show"),
      },
      appointments: [...waiting, ...closedToday].map(toAppointment),
      pendingPapers,
    },
  });
};

module.exports = get_today;
