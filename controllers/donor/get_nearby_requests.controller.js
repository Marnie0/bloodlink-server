const Request = require("../../models/request.model");
const { CAN_DONATE_TO } = require("../../constants/compat");
const {
  SECOND_WAVE_KM,
  FIRST_WAVE_KM,
  getPoint,
  getDistanceKm,
} = require("../../services/donor_matching.service");

// GET /api/donor/requests?filter=all|urgent|verified|lt5km|today  (FR-12, FR-14)

const get_nearby_requests = async (req, res) => {
  const donor = req.user;
  const filter = req.query.filter ?? "all"; // validateRequestsFilter اتأكد إنه من الـ 5 المسموحين

  // 1) نجيب الطلبات المفتوحة من الداتابيز
  const requests = await Request.find({
    status: "approved", // اتنشر (المستشفى أو الأدمن وافقوا على ورقته)
    neededBy: { $gt: new Date() }, // لسه ماخلصش وقته
    bloodType: { $in: CAN_DONATE_TO[donor.bloodType] ?? [] }, // فصيلة المريض تقبل من فصيلة المتبرع
    requesterId: { $ne: donor._id }, // مش طلب المتبرع نفسه
    $expr: { $lt: ["$pledgedUnits", "$units"] }, // لسه فيه وحدات محدش وعد بيها
  })
    // مش بنختار patientName ولا note ولا requesterId: ماينفعش يوصلوا للمتبرع
    .select(
      "referenceCode bloodType units pledgedUnits urgency neededBy trust governorate hospitalId",
    )
    // بيانات المستشفى اللي محتاجينها بس (من غير تليفون ولا رخصة ولا مستندات)
    .populate("hospitalId", "name area governorate partner location");

  // 2) موقع المتبرع (null لو مش متسجل)
  const donorPoint = getPoint(donor.location);

  // 3) نلف على الطلبات ونحسب المسافة لكل واحد
  const results = [];
  for (const request of requests) {
    const hospital = request.hospitalId;
    if (!hospital) continue; // المستشفى اتمسح: مفيش حاجة آمنة نعرضها

    const hospitalPoint = getPoint(hospital.location);
    let distanceKm = null;
    let locationMatch;

    if (donorPoint && hospitalPoint) {
      // نعرف الموقعين: بنحسب المسافة الحقيقية، واللي أبعد من 15 كم مش بنعرضه
      distanceKm = getDistanceKm(donorPoint, hospitalPoint);
      if (distanceKm > SECOND_WAVE_KM) continue;
      locationMatch = "distance";
    } else {
      // واحد من الموقعين ناقص: مش هنخترع مسافة.
      // بنعرض الطلب لو في نفس المحافظة بس، ونقول صراحة إن ده "نفس المحافظة" مش "قريب"
      if (request.governorate !== donor.governorate) continue;
      locationMatch = "governorate";
    }

    // نفس شكل الطلب اللي RequestsTable مستنيه
    results.push({
      id: request.referenceCode, // اللي بيظهر في الجدول: BL-2026-000014
      requestId: request._id, // اللي بيروح في لينك صفحة التفاصيل (GET /api/requests/:id عند هاجر)
      bloodType: request.bloodType,
      hospital: {
        name: hospital.name,
        area: hospital.area,
        partner: hospital.partner,
      },
      distanceKm,
      locationMatch,
      unitsNeeded: request.units,
      unitsPledged: request.pledgedUnits,
      trust: request.trust,
      urgency: request.urgency,
      expiresAt: request.neededBy,
    });
  }

  // 4) الفلتر اللي المتبرع داس عليه
  const todayInCairo = new Date().toLocaleDateString("en-CA", {
    timeZone: "Africa/Cairo",
  });
  let filtered = results;
  if (filter === "urgent") {
    // "عاجل" بيشمل urgent و critical (محمد ضاف critical = خلال 6 ساعات)
    filtered = results.filter((item) => ["urgent", "critical"].includes(item.urgency));
  } else if (filter === "verified") {
    filtered = results.filter((item) => item.trust === "verified");
  } else if (filter === "lt5km") {
    // المسافة لازم تكون معروفة فعلاً وأقل من 5 كم
    filtered = results.filter(
      (item) => item.distanceKm !== null && item.distanceKm < FIRST_WAVE_KM,
    );
  } else if (filter === "today") {
    // الطلبات اللي وقتها بيخلص النهارده بتوقيت مصر
    filtered = results.filter(
      (item) =>
        item.expiresAt.toLocaleDateString("en-CA", {
          timeZone: "Africa/Cairo",
        }) === todayInCairo,
    );
  }

  // 5) الترتيب: الأقرب الأول، واللي مسافته مش معروفة في الآخر، ولو متساويين الأقرب في الوقت
  filtered.sort((a, b) => {
    const distanceA = a.distanceKm ?? Infinity;
    const distanceB = b.distanceKm ?? Infinity;
    if (distanceA !== distanceB) return distanceA - distanceB;
    return a.expiresAt - b.expiresAt;
  });

  res
    .status(200)
    .json({
      status: 200,
      message: "Nearby requests",
      data: { requests: filtered },
    });
};

module.exports = get_nearby_requests;
