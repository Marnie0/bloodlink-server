// Demo data for the presentation: hospitals, donors, requesters, requests with papers, donations,
// notifications and reports, so every page shows realistic content.
//
//   npm run seed:demo          remove the old demo data (if any), then add it again
//   npm run seed:demo:clean    remove the demo data only
//
// It never touches anything else: every demo account and hospital uses the e-mail domain below,
// and the clean step only deletes what belongs to them.
// All demo accounts use the password in DEMO_PASSWORD.

require("dotenv").config({ quiet: true });
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/user.model");
const Hospital = require("../models/hospital.model");
const Request = require("../models/request.model");
const Paper = require("../models/paper.model");
const Donation = require("../models/donation.model");
const Notification = require("../models/notification.model");
const Report = require("../models/report.model");
const Counter = require("../models/counter.model");
const { canDonateTo } = require("../constants/compat");

const DEMO_DOMAIN = "demo.bloodlink.eg";
const DEMO_EMAIL = /@demo\.bloodlink\.eg$/;
const DEMO_PASSWORD = "BloodLink2026";
const PLACEHOLDER_URL =
  "https://res.cloudinary.com/demo/image/upload/sample.jpg";

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();
const at = (ms) => new Date(now + ms);
const year = new Date().getFullYear();

// ------------------------------------------------------------------ the data

// [name, area, governorate, address, lng, lat]
// prettier-ignore
const PARTNERS = [
  ["مستشفى النور التخصصي", "مدينة نصر", "القاهرة", "١٤ شارع مصطفى النحاس، مدينة نصر", 31.3449, 30.0626],
  ["مستشفى الشفاء العام", "المعادي", "القاهرة", "٢٢ شارع ٩، المعادي", 31.2569, 29.9602],
  ["مستشفى السلام الدولي", "المهندسين", "الجيزة", "٥ شارع جامعة الدول العربية، المهندسين", 31.2003, 30.0566],
  ["مستشفى الأمل الجامعي", "العباسية", "القاهرة", "شارع رمسيس، العباسية", 31.2836, 30.0729],
];
// prettier-ignore
const LISTED = [
  ["مستشفى الرحمة العام", "شبرا", "القاهرة", "شارع شبرا الرئيسي", 31.2441, 30.0961],
  ["مستشفى الحياة", "حلوان", "القاهرة", "شارع منصور، حلوان", 31.3342, 29.85],
  ["مستشفى المستقبل", "التجمع الخامس", "القاهرة", "شارع التسعين الشمالي، التجمع الخامس", 31.4913, 30.0074],
  ["مستشفى الهدى", "الدقي", "الجيزة", "شارع التحرير، الدقي", 31.2109, 30.0384],
];
// prettier-ignore
const APPLICANT = ["مستشفى الندى", "مصر الجديدة", "القاهرة", "شارع الحجاز، مصر الجديدة", 31.3304, 30.0911];

// Partner hospitals' own arrival steps (the donor sees them after accepting)
const ARRIVAL_STEPS = [
  { title: "ادخل من البوابة رقم ٢", text: "البوابة المقابلة لموقف السيارات." },
  {
    title: "اتجه إلى بنك الدم في المبنى ب",
    text: "الدور الأرضي، اتبع اللافتات الحمراء.",
  },
  {
    title: "اعرض رقم الموعد وبطاقة الرقم القومي",
    text: "يسجّل الموظف وصولك برقم الموعد.",
  },
  {
    title: "الفريق الطبي يفحصك ويقرر",
    text: "قد يُؤجَّل التبرع لأسباب طبية، وهذا طبيعي.",
  },
];

// [name, bloodType, area index in AREAS]
// prettier-ignore
const AREAS = [
  ["مدينة نصر", "القاهرة", 31.335, 30.058],
  ["المعادي", "القاهرة", 31.262, 29.966],
  ["المهندسين", "الجيزة", 31.205, 30.051],
  ["العباسية", "القاهرة", 31.278, 30.068],
  ["شبرا", "القاهرة", 31.249, 30.101],
  ["الدقي", "الجيزة", 31.214, 30.035],
  ["مصر الجديدة", "القاهرة", 31.324, 30.088],
  ["التجمع الخامس", "القاهرة", 31.475, 30.012],
];
// prettier-ignore
const DONORS = [
  ["أحمد محمود عبد الله", "O+", 0], ["منى خالد إبراهيم", "A+", 0], ["كريم علي حسن", "B+", 1],
  ["نور حسن مصطفى", "O-", 3], ["ياسر سمير فؤاد", "A-", 0], ["هبة عادل سالم", "AB+", 2],
  ["محمد طارق يوسف", "O+", 2], ["سلمى أشرف كامل", "B-", 5], ["عمرو جمال الدين", "A+", 3],
  ["ريم وليد شريف", "O+", 6], ["مصطفى إبراهيم عيد", "AB-", 1], ["دينا سامح فتحي", "A+", 4],
  ["حسام الدين رفعت", "O-", 7], ["فاطمة الزهراء سيد", "B+", 6], ["خالد منصور صبري", "O+", 4],
  ["إسراء محمد عطية", "A-", 5], ["يوسف هشام نبيل", "B+", 7], ["مريم عبد الرحمن", "O+", 1],
  ["طارق فهمي زكي", "A+", 2], ["شيماء رضا أمين", "O-", 0], ["زياد أحمد شوقي", "AB+", 3],
  ["آية مجدي حلمي", "B-", 6], ["عبد الله سعيد", "O+", 5], ["ندى ياسين عمر", "A+", 7],
];
// prettier-ignore
const REQUESTERS = [
  ["سارة إبراهيم محمد", 0], ["هالة مصطفى", 1], ["عمر فتحي", 2], ["رانيا جمال", 3],
  ["محمود السيد", 4], ["إيمان عبد العزيز", 5], ["حازم يحيى", 6], ["ولاء سمير", 7],
];

// The presenter account: donor (O-, verified, near the first partner), requester and admin in one,
// so the whole story can be shown from one login. It is also donor index ME and requester index ME_REQ.
const PRESENTER = { name: "يوسف عبد الرحمن", bloodType: "O-", area: 0 };
const ME = DONORS.length;
const ME_REQ = REQUESTERS.length;

// The requests. hospital: "P0".."P3" partner, "L0".."L3" listed.
// pledged: donor indexes that accepted (status pledged). donated: donors who already donated.
// prettier-ignore
const REQUESTS = [
  // open and urgent (the red card on Home)
  { by: 0, h: "P0", patient: "محمد أحمد علي", type: "O+", units: 3, urgency: "critical", in: 7 * HOUR, posted: 3 * HOUR, reason: "نزيف بعد حادث سير", dept: "قسم الطوارئ", rel: "ابنة المريض", pledged: [22] },
  { by: 1, h: "L0", patient: "عائشة محمود حسن", type: "A+", units: 2, urgency: "urgent", in: 20 * HOUR, posted: 5 * HOUR, reason: "عملية قلب مفتوح", dept: "قسم جراحة القلب", rel: "ابن المريضة", pledged: [18], selfConfirm: [18] },
  { by: 2, h: "P2", patient: "إبراهيم سعد", type: "B+", units: 2, urgency: "urgent", in: 30 * HOUR, posted: 9 * HOUR, reason: "عملية جراحية مجدولة", dept: "قسم الجراحة العامة", rel: "أخو المريض", pledged: [ME] },
  { by: 3, h: "P3", patient: "ليلى عبد الحميد", type: "O-", units: 2, urgency: "critical", in: 40 * HOUR, posted: 2 * HOUR, reason: "ولادة قيصرية مع نزيف", dept: "قسم النساء والتوليد", rel: "زوج المريضة", pledged: [3] },
  // open, normal
  { by: 4, h: "P1", patient: "حسن مصطفى كامل", type: "A-", units: 1, urgency: "normal", in: 3 * DAY, posted: 20 * HOUR, reason: "علاج كيماوي", dept: "قسم الأورام", rel: "ابن المريض", pledged: [] },
  { by: 5, h: "L3", patient: "سعاد إبراهيم", type: "AB+", units: 2, urgency: "normal", in: 4 * DAY, posted: 1 * DAY, reason: "أنيميا حادة", dept: "قسم الباطنة", rel: "ابنة المريضة", pledged: [5] },
  { by: 6, h: "P0", patient: "يحيى زكريا", type: "B-", units: 1, urgency: "urgent", in: 2 * DAY, posted: 14 * HOUR, reason: "عملية جراحية مجدولة", dept: "قسم العظام", rel: "ابن المريض", pledged: [] },
  { by: 7, h: "L2", patient: "نادية فؤاد", type: "O+", units: 4, urgency: "normal", in: 5 * DAY, posted: 2 * DAY, reason: "زراعة كبد", dept: "قسم الجراحة", rel: "أخت المريضة", pledged: [12, 9] },
  { by: 0, h: "P1", patient: "أمير خالد", type: "A+", units: 2, urgency: "normal", in: 3.5 * DAY, posted: 1.5 * DAY, reason: "غسيل كلوي", dept: "قسم الكلى", rel: "أم المريض", pledged: [4] },
  { by: 1, h: "L1", patient: "جمال عبد الناصر سيد", type: "O+", units: 1, urgency: "urgent", in: 26 * HOUR, posted: 6 * HOUR, reason: "قرحة نازفة", dept: "قسم الجهاز الهضمي", rel: "ابن المريض", pledged: [] },
  // waiting for the paper review (hospital portal + admin dashboard)
  { by: 2, h: "P0", patient: "رحاب عزت", type: "A+", units: 2, urgency: "urgent", in: 2 * DAY, posted: 1 * HOUR, status: "pending", reason: "عملية جراحية مجدولة", dept: "قسم الجراحة", rel: "زوج المريضة" },
  { by: 3, h: "P2", patient: "مدحت شكري", type: "O+", units: 1, urgency: "normal", in: 4 * DAY, posted: 2 * HOUR, status: "pending", reason: "علاج كيماوي", dept: "قسم الأورام", rel: "ابن المريض" },
  { by: 4, h: "L0", patient: "منيرة سالم", type: "B+", units: 2, urgency: "critical", in: 30 * HOUR, posted: 40 * 60 * 1000, status: "pending", reason: "حادث سير", dept: "قسم الطوارئ", rel: "ابنة المريضة" },
  // finished in the past (donor history, completed requests)
  { by: 5, h: "P0", patient: "صابر عبد العليم", type: "O+", units: 2, urgency: "urgent", in: -20 * DAY, posted: 22 * DAY, status: "completed", reason: "عملية جراحية مجدولة", dept: "قسم الجراحة", rel: "ابن المريض", donated: [6, 19] },
  { by: 6, h: "P3", patient: "هدى رمضان", type: "A+", units: 1, urgency: "normal", in: -45 * DAY, posted: 48 * DAY, status: "completed", reason: "أنيميا حادة", dept: "قسم الباطنة", rel: "ابنة المريضة", donated: [1] },
  { by: 7, h: "P1", patient: "سمير لطفي", type: "B+", units: 2, urgency: "normal", in: -75 * DAY, posted: 80 * DAY, status: "completed", reason: "غسيل كلوي", dept: "قسم الكلى", rel: "أخو المريض", donated: [2, ME] },
  { by: 2, h: "P2", patient: "عزيزة حامد", type: "A+", units: 3, urgency: "critical", in: -12 * DAY, posted: 13 * DAY, status: "completed", reason: "نزيف بعد ولادة", dept: "قسم النساء والتوليد", rel: "زوج المريضة", donated: [8, 11, 23] },
  { by: 3, h: "P3", patient: "رامي عادل", type: "B+", units: 2, urgency: "urgent", in: -33 * DAY, posted: 35 * DAY, status: "completed", reason: "حادث سير", dept: "قسم الطوارئ", rel: "أخو المريض", donated: [13, 16] },
  { by: 4, h: "P0", patient: "نبيلة مرسي", type: "O+", units: 3, urgency: "normal", in: -58 * DAY, posted: 62 * DAY, status: "completed", reason: "عملية جراحية مجدولة", dept: "قسم الجراحة", rel: "ابنة المريضة", donated: [9, 14, 17] },
  { by: 6, h: "P1", patient: "شريف أنور", type: "AB+", units: 3, urgency: "urgent", in: -90 * DAY, posted: 92 * DAY, status: "completed", reason: "علاج كيماوي", dept: "قسم الأورام", rel: "ابن المريض", donated: [5, 20, 0] },
  // the presenter's own requests: open with a donation to confirm, waiting for hospital1, done, rejected
  { by: ME_REQ, h: "P0", patient: "عبد الرحمن يوسف", type: "A+", units: 3, urgency: "urgent", in: 30 * HOUR, posted: 8 * HOUR, reason: "عملية استبدال صمام", dept: "قسم جراحة القلب", rel: "ابن المريض", pledged: [15, 3], selfConfirm: [15] },
  { by: ME_REQ, h: "P0", patient: "فاطمة حسين", type: "O+", units: 2, urgency: "normal", in: 3 * DAY, posted: 30 * 60 * 1000, status: "pending", reason: "عملية جراحية مجدولة", dept: "قسم الجراحة", rel: "ابن المريضة" },
  { by: ME_REQ, h: "P3", patient: "حسين يوسف", type: "B+", units: 2, urgency: "critical", in: -40 * DAY, posted: 41 * DAY, status: "completed", reason: "حادث سير", dept: "قسم الطوارئ", rel: "ابن المريض", donated: [7, 21] },
  { by: ME_REQ, h: "L3", patient: "سميرة علي", type: "AB+", units: 1, urgency: "normal", in: 2 * DAY, posted: 2 * DAY, status: "rejected", reason: "أنيميا حادة", dept: "قسم الباطنة", rel: "ابن المريضة", reviewReason: "اسم المريض في الورقة لا يطابق الطلب." },
  // closed in other ways
  { by: 0, h: "L3", patient: "فريدة نبيل", type: "AB-", units: 1, urgency: "normal", in: 2 * DAY, posted: 3 * DAY, status: "rejected", reason: "عملية جراحية مجدولة", dept: "قسم الجراحة", rel: "ابنة المريضة", reviewReason: "الورقة غير واضحة، ارفع صورة أوضح." },
  { by: 1, h: "L1", patient: "كمال عبده", type: "O+", units: 2, urgency: "urgent", in: -1 * DAY, posted: 4 * DAY, status: "expired", reason: "حادث سير", dept: "قسم الطوارئ", rel: "ابن المريض" },
];

// ------------------------------------------------------------------ helpers

const pad = (n, width) => String(n).padStart(width, "0");
const phone = (group, i) => `015${group}${pad(i, 6)}`; // 015 + group + 6 digits: unique per group
const point = (lng, lat) => ({ type: "Point", coordinates: [lng, lat] });
// a few hundred metres around the area centre, so donors aren't all on one spot
const near = (lng, lat, i) =>
  point(
    lng + ((i * 37) % 13) / 1000 - 0.006,
    lat + ((i * 53) % 11) / 1000 - 0.005,
  );

// Write createdAt / updatedAt directly (Mongoose sets them to "now" on create)
const backdate = (Model, id, date) =>
  Model.collection.updateOne(
    { _id: id },
    { $set: { createdAt: date, updatedAt: date } },
  );

// Upload the sample images once (if Cloudinary is configured), else use a placeholder
async function paperImages() {
  if (!process.env.CLOUDINARY_CLOUD_NAME)
    return {
      request: PLACEHOLDER_URL,
      certificate: PLACEHOLDER_URL,
      avatar: null,
    };
  const cloudinary = require("../config/cloudinary");
  const upload = (file) =>
    cloudinary.uploader.upload(path.join(__dirname, "demo", file), {
      folder: "bloodlink/demo",
      public_id: path.parse(file).name,
      overwrite: true,
    });
  const [request, certificate, avatar] = await Promise.all([
    upload("request_paper.png"),
    upload("certificate.png"),
    upload("presenter_avatar.png"),
  ]);
  return {
    request: request.secure_url,
    certificate: certificate.secure_url,
    avatar: avatar.secure_url,
  };
}

// ------------------------------------------------------------------ clean

async function clean() {
  const users = await User.find({ email: DEMO_EMAIL }).select("_id");
  const hospitals = await Hospital.find({ email: DEMO_EMAIL }).select("_id");
  const userIds = users.map((u) => u._id);
  const hospitalIds = hospitals.map((h) => h._id);
  const requests = await Request.find({
    $or: [
      { requesterId: { $in: userIds } },
      { hospitalId: { $in: hospitalIds } },
    ],
  }).select("_id referenceCode");
  const requestIds = requests.map((r) => r._id);
  const codes = requests.map((r) => r.referenceCode).filter(Boolean);

  const results = await Promise.all([
    Donation.deleteMany({
      $or: [
        { donorId: { $in: userIds } },
        { requestId: { $in: requestIds } },
        { hospitalId: { $in: hospitalIds } },
      ],
    }),
    Paper.deleteMany({
      $or: [
        { owner: { $in: userIds } },
        { hospital: { $in: hospitalIds } },
        { request: { $in: requestIds } },
      ],
    }),
    // also notifications of real users that point at a demo request
    Notification.deleteMany({
      $or: [
        { userId: { $in: userIds } },
        { link: { $in: codes.map((c) => `/requests/${c}`) } },
      ],
    }),
    Report.deleteMany({
      $or: [
        { userId: { $in: userIds } },
        { reporterId: { $in: userIds } },
        { requestId: { $in: requestIds } },
      ],
    }),
  ]);
  await Request.deleteMany({ _id: { $in: requestIds } });
  await Hospital.deleteMany({ _id: { $in: hospitalIds } });
  await User.deleteMany({ _id: { $in: userIds } });

  const [donations, papers, notifications, reports] = results.map(
    (r) => r.deletedCount,
  );
  console.log(
    `Removed demo data: ${userIds.length} users, ${hospitalIds.length} hospitals, ${requestIds.length} requests, ` +
      `${papers} papers, ${donations} donations, ${notifications} notifications, ${reports} reports`,
  );
}

// ------------------------------------------------------------------ seed

async function seed() {
  const password = await bcrypt.hash(DEMO_PASSWORD, 10);
  const images = await paperImages();
  const account = (name, email, roles, extra) =>
    User.create({
      name,
      email: `${email}@${DEMO_DOMAIN}`,
      password,
      roles,
      termsAcceptedAt: new Date(),
      ...extra,
    });

  // --- accounts
  const admin = await account("فريق مراجعة BloodLink", "admin", ["admin"], {
    phone: phone("50", 1),
    governorate: "القاهرة",
    area: "وسط البلد",
  });
  const staff = [];
  for (const [i, h] of [...PARTNERS, APPLICANT].entries()) {
    staff.push(
      await account(
        `موظف بنك الدم · ${h[0]}`,
        `hospital${i + 1}`,
        ["hospital"],
        {
          phone: phone("51", i + 1),
          governorate: h[2],
          area: h[1],
        },
      ),
    );
  }
  const requesters = [];
  for (const [i, [name, a]] of REQUESTERS.entries()) {
    const [area, gov, lng, lat] = AREAS[a];
    requesters.push(
      await account(name, `requester${i + 1}`, ["requester"], {
        phone: phone("52", i + 1),
        governorate: gov,
        area,
        location: near(lng, lat, i + 40),
      }),
    );
  }
  const donors = [];
  for (const [i, [name, bloodType, a]] of DONORS.entries()) {
    const [area, gov, lng, lat] = AREAS[a];
    donors.push(
      await account(name, `donor${i + 1}`, ["donor"], {
        phone: phone("53", i + 1),
        bloodType,
        governorate: gov,
        area,
        location: near(lng, lat, i),
        available: i % 9 !== 8, // a few donors are "not available" right now
      }),
    );
  }
  // spread signups over the last months
  for (const [i, u] of [...donors, ...requesters].entries())
    await backdate(User, u._id, at(-(10 + i * 4) * DAY));

  // --- hospitals
  const hospitalDoc = (
    [name, area, governorate, address, lng, lat],
    i,
    extra,
  ) => ({
    name,
    area,
    governorate,
    address,
    email: `${extra.ownerId ? "partner" : "listed"}${i + 1}@${DEMO_DOMAIN}`,
    location: point(lng, lat),
    ...extra,
  });
  const partners = [];
  for (const [i, h] of PARTNERS.entries()) {
    partners.push(
      await Hospital.create(
        hospitalDoc(h, i, {
          ownerId: staff[i]._id,
          status: "approved",
          reviewedBy: admin._id,
          reviewedAt: at(-60 * DAY),
          contact: "قسم بنك الدم",
          phone: phone("54", i + 1),
          license: `MOH-${year - 6 + i}-${pad(4821 + i * 137, 5)}`,
          documentUrl: images.request,
          bloodBank: [
            "المبنى ب · الدور الأرضي",
            "المبنى الرئيسي · الدور الأول",
            "مبنى العيادات · الدور الأرضي",
            "المبنى ج · الدور الثاني",
          ][i],
          hours: { open: "08:00", close: i % 2 ? "20:00" : "22:00" },
          arrivalSteps: i === 0 ? ARRIVAL_STEPS : undefined,
        }),
      ),
    );
  }
  const listed = [];
  for (const [i, h] of LISTED.entries())
    listed.push(
      await Hospital.create(hospitalDoc(h, i, { status: "approved" })),
    );
  // a partner application waiting for the admin
  await Hospital.create(
    hospitalDoc(APPLICANT, 9, {
      ownerId: staff[4]._id,
      status: "pending",
      contact: "د. سامي عبد الله، مدير بنك الدم",
      phone: phone("54", 9),
      license: `MOH-${year}-${pad(9154, 5)}`,
      documentUrl: images.request,
    }),
  );
  const hospitalOf = (key) =>
    (key[0] === "P" ? partners : listed)[Number(key[1])];

  // --- blood-type certificates: most verified by a partner hospital, some by the team, a few waiting
  const certNumber = async () =>
    `BC-${year}-${pad(await Counter.next(`certificate-${year}`), 6)}`;
  for (const [i, donor] of donors.entries()) {
    const partnerIndex = i % partners.length;
    const waiting = i >= 20;
    const byTeam = i >= 16 && !waiting;
    const paper = await Paper.create({
      owner: donor._id,
      hospital: partners[partnerIndex]._id,
      referenceNumber: await certNumber(),
      documentType: "blood_certificate",
      documentUrl: images.certificate,
      bloodType: donor.bloodType,
      bloodTypeSource: "declared",
      certificateDate: at(-(200 + i * 9) * DAY),
      status: waiting ? "pending" : "approved",
      reviewedBy: waiting
        ? undefined
        : byTeam
          ? admin._id
          : staff[partnerIndex]._id,
      reviewedAt: waiting ? undefined : at(-(5 + i) * DAY),
    });
    await backdate(Paper, paper._id, at(-(8 + i) * DAY));
  }

  // --- the presenter (see PRESENTER)
  {
    const [area, gov, lng, lat] = AREAS[PRESENTER.area];
    const me = await account(
      PRESENTER.name,
      "presenter",
      ["donor", "requester", "admin"],
      {
        phone: phone("55", 1),
        bloodType: PRESENTER.bloodType,
        governorate: gov,
        area,
        location: near(lng, lat, 99),
        avatarUrl: images.avatar,
      },
    );
    await backdate(User, me._id, at(-200 * DAY));
    await Paper.create({
      owner: me._id,
      hospital: partners[0]._id,
      referenceNumber: await certNumber(),
      documentType: "blood_certificate",
      documentUrl: images.certificate,
      bloodType: PRESENTER.bloodType,
      bloodTypeSource: "declared",
      certificateDate: at(-300 * DAY),
      status: "approved",
      reviewedBy: staff[0]._id,
      reviewedAt: at(-190 * DAY),
    });
    donors.push(me);
    requesters.push(me);
  }

  // --- requests, their papers, donations
  // when each donor last donated (ms from now), to keep pledges medically sensible
  const lastDonated = new Map();
  for (const r of REQUESTS)
    for (const d of r.donated ?? [])
      lastDonated.set(d, Math.max(lastDonated.get(d) ?? -Infinity, r.in));
  const created = [];
  for (const r of REQUESTS) {
    const hospital = hospitalOf(r.h);
    const requester = requesters[r.by];
    const status = r.status ?? "approved";
    const reviewed = !["pending"].includes(status);
    const reviewer = hospital.partner
      ? staff[partners.indexOf(hospital)]
      : admin;
    const trust =
      !reviewed || status === "rejected"
        ? "pending"
        : hospital.partner
          ? "verified"
          : "looks_valid";
    const holding = (r.pledged ?? []).length + (r.donated ?? []).length;

    const request = await Request.create({
      requesterId: requester._id,
      hospitalId: hospital._id,
      patientName: r.patient,
      bloodType: r.type,
      units: r.units,
      urgency: r.urgency,
      neededBy: at(r.in),
      governorate: hospital.governorate,
      area: hospital.area,
      status,
      trust,
      pledgedUnits: holding,
      reason: r.reason,
      department: r.dept,
      relation: r.rel,
      reviewedBy: reviewed ? reviewer._id : undefined,
      reviewedAt: reviewed ? at(-r.posted + HOUR) : undefined,
    });
    await backdate(Request, request._id, at(-r.posted));

    const paper = await Paper.create({
      owner: requester._id,
      hospital: hospital._id,
      request: request._id,
      referenceNumber: `PP-${year}-${pad(await Counter.next(`paper-${year}`), 6)}`,
      documentType: "blood_request",
      documentUrl: images.request,
      bloodType: r.type,
      isUrgent: r.urgency !== "normal",
      status:
        status === "pending"
          ? "pending"
          : status === "rejected"
            ? "rejected"
            : "approved",
      reviewReason: r.reviewReason ?? "",
      reviewedBy: reviewed ? reviewer._id : undefined,
      reviewedAt: reviewed ? at(-r.posted + HOUR) : undefined,
    });
    await backdate(Paper, paper._id, at(-r.posted));

    for (const [k, d] of (r.pledged ?? []).entries()) {
      const donor = donors[d];
      if (lastDonated.get(d) > -56 * DAY)
        throw new Error(`${donor.name} donated less than 56 days ago`);
      if (!canDonateTo(donor.bloodType, r.type))
        throw new Error(`${donor.name} can't donate to ${r.type}`);
      const donation = await Donation.create({
        requestId: request._id,
        donorId: donor._id,
        hospitalId: hospital._id,
        validUntil: request.neededBy,
        donorConfirmed: (r.selfConfirm ?? []).includes(d) ? "donated" : null,
      });
      await backdate(Donation, donation._id, at(-r.posted + (k + 1) * HOUR));
    }
    for (const d of r.donated ?? []) {
      const donor = donors[d];
      if (!canDonateTo(donor.bloodType, r.type))
        throw new Error(`${donor.name} can't donate to ${r.type}`);
      const donation = await Donation.create({
        requestId: request._id,
        donorId: donor._id,
        hospitalId: hospital._id,
        validUntil: request.neededBy,
        status: "donated",
        confirmedBy: "hospital",
        confirmedAt: at(r.in - 2 * HOUR),
      });
      await backdate(Donation, donation._id, at(-r.posted + 2 * HOUR));
    }
    created.push({ request, requester, hospital, r });
  }

  // --- notifications (the bell)
  const notes = [];
  for (const { request, requester, hospital, r } of created) {
    const link = `/requests/${request.referenceCode}`;
    if (request.status === "approved" && hospital.partner)
      notes.push([
        requester,
        "أكّد المستشفى ورقة طلبك، وأصبح طلبك موثّقاً وظاهراً للمتبرعين.",
        link,
        r.posted - HOUR,
        true,
      ]);
    if (request.status === "approved" && !hospital.partner)
      notes.push([
        requester,
        "تمت مراجعة ورقة طلبك ووافقنا عليها",
        link,
        r.posted - HOUR,
        true,
      ]);
    if (request.status === "rejected")
      notes.push([
        requester,
        `لم يؤكد المستشفى الورقة، ارفع ورقة صحيحة. السبب: ${r.reviewReason}`,
        link,
        r.posted - HOUR,
        false,
      ]);
    for (const [k] of (r.pledged ?? []).entries())
      notes.push([
        requester,
        "وافق متبرع على طلبك",
        link,
        r.posted - (k + 1) * HOUR,
        k > 0,
      ]);
    for (const d of r.donated ?? [])
      notes.push([
        donors[d],
        "شكراً لك! سجّل المستشفى تبرعك، وأصبحت متبرعاً موثّقاً.",
        "/donor/history",
        -r.in + 2 * HOUR,
        true,
      ]);
  }
  for (const [i, d] of donors.slice(0, 20).entries())
    notes.push([
      d,
      "أكّد المستشفى شهادة فصيلتك.",
      "/donor/certificate",
      (5 + i) * DAY,
      true,
    ]);
  for (const [user, text, link, ago, read] of notes) {
    const n = await Notification.create({ userId: user._id, text, link, read });
    await backdate(Notification, n._id, at(-ago));
  }

  // --- two reports for the admin queue
  const reported = created[7];
  await Report.create({
    referenceCode: `RP-${year}-${pad(await Counter.next(`report-${year}`), 6)}`,
    userId: reported.requester._id,
    reporterId: donors[10]._id,
    requestId: reported.request._id,
    subject: "طلب مقابل مادي للمواصلات",
    category: "money",
    priority: "high",
    details:
      "بعد الموافقة اتصل بي شخص وطلب مبلغاً لتغطية المواصلات قبل الحضور إلى المستشفى.",
  });
  await Report.create({
    referenceCode: `RP-${year}-${pad(await Counter.next(`report-${year}`), 6)}`,
    userId: requesters[1]._id,
    reporterId: donors[13]._id,
    requestId: created[9].request._id,
    subject: "بيانات الطلب غير متطابقة",
    category: "misinformation",
    details:
      "القسم المذكور في الطلب غير موجود في المستشفى حسب ما قاله موظف الاستقبال.",
  });

  const open = created.filter((c) => c.request.status === "approved").length;
  console.log(
    `Added demo data: 1 admin, ${staff.length} hospital staff, ${requesters.length} requesters, ${donors.length} donors, ` +
      `${partners.length + listed.length + 1} hospitals (${partners.length} partners, 1 application), ` +
      `${created.length} requests (${open} open), ${notes.length} notifications, 2 reports.`,
  );
  console.log(`Sign in with any demo account, password: ${DEMO_PASSWORD}`);
  console.log(
    `  presenter@${DEMO_DOMAIN} (${PRESENTER.name}: donor + requester + admin)`,
  );
  console.log(
    `  admin@${DEMO_DOMAIN}  ·  hospital1@${DEMO_DOMAIN} (${PARTNERS[0][0]})`,
  );
  console.log(
    `  requester1@${DEMO_DOMAIN} (${REQUESTERS[0][0]})  ·  donor1@${DEMO_DOMAIN} (${DONORS[0][0]}, ${DONORS[0][1]})`,
  );
}

// ------------------------------------------------------------------ run

(async () => {
  if (!process.env.MONGO_URL) throw new Error("MONGO_URL is missing (.env)");
  await mongoose.connect(process.env.MONGO_URL);
  await Promise.all([
    User.init(),
    Hospital.init(),
    Request.init(),
    Donation.init(),
  ]);
  await clean();
  if (!process.argv.includes("--clean")) await seed();
  await mongoose.disconnect();
})().catch(async (error) => {
  console.error("Seed failed:", error.message);
  await mongoose.disconnect();
  process.exit(1);
});
