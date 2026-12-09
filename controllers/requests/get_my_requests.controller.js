const Request = require("../../models/request.model");
const Donation = require("../../models/donation.model");

// GET /api/requests/mine: طلبات المستخدم بس، الأحدث الأول.
// الشكل ده بالظبط اللي صفحة "طلباتي" متوقعاه.
const get_my_requests = async (req, res, next) => {
  try {
    const requests = await Request.find({ requesterId: req.user._id })
      .sort({ createdAt: -1, _id: -1 })
      .populate("hospitalId", "name area");

    // تبرعات المتبرع قال "تمت" وصاحب الطلب لسه ما أكدش
    const waiting = await Donation.aggregate([
      {
        $match: {
          requestId: { $in: requests.map((r) => r._id) },
          status: "pledged",
          donorConfirmed: "donated",
          requesterConfirmed: null,
        },
      },
      { $group: { _id: "$requestId", count: { $sum: 1 } } },
    ]);
    const waitingBy = new Map(waiting.map((w) => [String(w._id), w.count]));

    const data = requests.map((r) => ({
      id: r.id,
      referenceCode: r.referenceCode,
      bloodType: r.bloodType,
      units: r.units,
      pledgedUnits: r.pledgedUnits,
      urgency: r.urgency,
<<<<<<< HEAD
      neededBy: r.neededBy,
=======
>>>>>>> 37a78f1aac3e0f7316972a9b12f8db09b7e65392
      status: r.status,
      trust: r.trust,
      createdAt: r.createdAt,
      hospital: r.hospitalId && { name: r.hospitalId.name, area: r.hospitalId.area },
      awaitingConfirmation: waitingBy.get(String(r._id)) ?? 0,
    }));

    res.status(200).json({ status: 200, message: "Requests loaded", data: { requests: data } });
  } catch (error) {
    next(error);
  }
};

module.exports = get_my_requests;