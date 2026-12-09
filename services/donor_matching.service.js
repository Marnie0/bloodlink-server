const User = require("../models/user.model");
const Donation = require("../models/donation.model");
const { CAN_DONATE_TO } = require("../constants/compat");

// الملف ده فيه منطق "مين يناسب مين" بتاع المتبرع:
// - نقرا الموقع من الداتابيز ونتأكد إنه حقيقي
// - نحسب المسافة بين المتبرع والمستشفى
// - نجيب المتبرعين المناسبين لموجة إشعارات (5 كم ثم 15 كم)

// فترة الراحة بعد التبرع: الـ requirements (FR-21) بتقول "فترة" من غير رقم.
// الـ 56 يوم دي افتراض مؤقت متفقين عليه من الداتا التجريبية بتاعة الفرونت، مش قرار طبي.
// لو الفريق اتفق على رقم تاني بنغيره هنا بس.
const REST_PERIOD_DAYS = 56;

// موجات الإشعارات (FR-13): الأول 5 كم، وبعدين 15 كم
const FIRST_WAVE_KM = 5;
const SECOND_WAVE_KM = 15;

// موديل المستشفى بيحط النقطة دي (وسط القاهرة) لو محدش دخّل موقع حقيقي،
// فلو لقيناها مش هنعتبرها موقع حقيقي عشان مانطلعش مسافة غلط.
const DEFAULT_HOSPITAL_POINT = [31.2357, 30.0444];

// بتاخد location بشكل GeoJSON زي { type: "Point", coordinates: [lng, lat] }
// وبترجع { lat, lng } لو الموقع حقيقي، أو null لو ناقص أو غلط أو هو النقطة الافتراضية
const getPoint = (location) => {
  const coordinates = location?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;

  // GeoJSON بيكتب خط الطول (lng) الأول وبعده خط العرض (lat)
  const [lng, lat] = coordinates;
  if (typeof lng !== "number" || typeof lat !== "number") return null;
  if (Math.abs(lng) > 180 || Math.abs(lat) > 90) return null;
  if (lng === 0 && lat === 0) return null;
  if (lng === DEFAULT_HOSPITAL_POINT[0] && lat === DEFAULT_HOSPITAL_POINT[1]) return null;

  return { lat, lng };
};

// المسافة بالكيلومتر بين نقطتين على الأرض (معادلة Haversine)
// الأرض كورة، فمينفعش نحسب المسافة كخط مستقيم على ورقة.
const getDistanceKm = (from, to) => {
  const EARTH_RADIUS_KM = 6371;
  const toRadians = (degrees) => (degrees * Math.PI) / 180;

  // الفرق في خط العرض وخط الطول بالراديان
  const latDifference = toRadians(to.lat - from.lat);
  const lngDifference = toRadians(to.lng - from.lng);

  // a = مربع نص "الوتر" بين النقطتين
  const a =
    Math.sin(latDifference / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(lngDifference / 2) ** 2;

  // c = الزاوية عند مركز الأرض، والمسافة = نص القطر × الزاوية
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = EARTH_RADIUS_KM * c;

  // بنقرّب لرقم عشري واحد: 2.37 -> 2.4
  return Math.round(distance * 10) / 10;
};

// بترجع المتبرعين اللي المفروض يوصلهم إشعار عن طلب معين في موجة معينة (1 أو 2).
// الفانكشن دي لسه محدش بيناديها: اللي بينشر الطلب (وقت ما يبقى approved) هو اللي يناديها
// ويبعت لكل متبرع notify(...). الموجات ميزة مستقبلية بقرار الفريق، فالفانكشن جاهزة بس مش متوصلة.
const findDonorsForWave = async (request, hospital, wave) => {
  // من غير موقع حقيقي للمستشفى مينفعش نعرف مين قريب
  const hospitalPoint = getPoint(hospital?.location);
  if (!hospitalPoint) return [];

  // الموجة 1: من 0 لـ 5 كم — الموجة 2: من 5 لـ 15 كم (عشان اللي جاله إشعار مايجيلوش تاني)
  const minKm = wave === 2 ? FIRST_WAVE_KM : 0;
  const maxKm = wave === 2 ? SECOND_WAVE_KM : FIRST_WAVE_KM;

  // الفصائل اللي تقدر تدي فصيلة المريض (مثلاً مريض A+ يقبل من O-, O+, A-, A+)
  // Object.keys بترجع كل فصايل المتبرعين، والـ filter بيسيب اللي جدولها فيه فصيلة المريض
  const donorTypes = Object.keys(CAN_DONATE_TO).filter((donorType) =>
    CAN_DONATE_TO[donorType].includes(request.bloodType),
  );

  // المتبرعين اللي اتبرعوا من أقل من 56 يوم لسه في فترة الراحة، فبنشيلهم
  const restStart = new Date(Date.now() - REST_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  const recentDonations = await Donation.find({ status: "donated", confirmedAt: { $gt: restStart } }).select(
    "donorId",
  );
  const restingDonorIds = recentDonations.map((donation) => donation.donorId);

  // $nearSphere بيستخدم الـ 2dsphere index اللي في User Model عشان يجيب اللي جوه المسافة بس
  const donors = await User.find({
    _id: { $ne: request.requesterId, $nin: restingDonorIds },
    roles: "donor",
    status: "active",
    available: { $ne: false }, // المفتاح مقفول = مفيش إشعارات (US-06)
    bloodType: { $in: donorTypes },
    location: {
      $nearSphere: {
        $geometry: { type: "Point", coordinates: [hospitalPoint.lng, hospitalPoint.lat] },
        $minDistance: minKm * 1000, // بالمتر
        $maxDistance: maxKm * 1000,
      },
    },
  }).select("_id");

  return donors;
};

module.exports = {
  REST_PERIOD_DAYS,
  FIRST_WAVE_KM,
  SECOND_WAVE_KM,
  getPoint,
  getDistanceKm,
  findDonorsForWave,
};
