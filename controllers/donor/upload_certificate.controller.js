const Hospital = require("../../models/hospital.model");
const Paper = require("../../models/paper.model");
const notify = require("../../services/notification.service");
const {
  uploadPrivateCertificate,
  deleteCertificateFile,
  nextCertificateNumber,
} = require("../../services/certificate.service");

// POST /api/donor/certificate  (multipart/form-data: file, hospitalId, date, aiConsent)  (US-02, FR-05)

const upload_certificate = async (req, res) => {
  const donor = req.user;
  const { hospitalId, date, aiConsent } = req.body;
  const hasConsent = aiConsent === "true"; // الفورم بيبعت نص، فبنحوله boolean

  // 1) المستشفى لازم يكون موجود ومعتمد
  const hospital = await Hospital.findOne({
    _id: hospitalId,
    status: "approved",
  }).select("name area partner ownerId");
  if (!hospital) {
    return res
      .status(404)
      .json({ status: 404, message: "Hospital not found", data: null });
  }

  // 2) الموافقة على الفحص الآلي (NFR-07) مطلوبة للمستشفى غير الشريك بس،
  //    لأن الشريك بيراجع موظفينه الورقة بنفسهم مش جهاز
  if (!hospital.partner && !hasConsent) {
    return res.status(400).json({
      status: 400,
      message: "Consent is required for non-partner hospitals",
      data: null,
    });
  }

  // 3) لو المتبرع عنده شهادة قديمة لسه محدش راجعها، الجديدة هتحل محلها (نمسحها بعد ما الجديدة تتحفظ)
  const oldPendingPaper = await Paper.findOne({
    owner: donor._id,
    documentType: "blood_certificate",
    status: "pending",
  });

  // 4) نرفع الملف على Cloudinary كملف خاص
  let uploaded;
  try {
    uploaded = await uploadPrivateCertificate(
      req.file.buffer,
      `bloodlink/donor-certificates/${donor._id}`,
    );
  } catch (error) {
    console.error("Cloudinary upload failed", error.message);
    return res.status(502).json({
      status: 502,
      message: "Certificate upload failed, try again",
      data: null,
    });
  }

  // 5) نحفظ الـ Paper في الداتابيز. لو الحفظ فشل، نمسح الملف اللي اترفع عشان مايفضلش ملف يتيم
  let paper;
  try {
    paper = await Paper.create({
      owner: donor._id,
      hospital: hospital._id,
      referenceNumber: await nextCertificateNumber(),
      documentType: "blood_certificate",
      documentUrl: uploaded.secure_url, // لينك خاص: مش بيفتح من غير توقيع
      documentPublicId: uploaded.public_id,
      documentResourceType: uploaded.resource_type,
      documentFormat: uploaded.format,
      // Paper Model محتاج bloodType. احنا ماقريناش حاجة من الملف،
      // فدي الفصيلة اللي المتبرع كتبها وهو بيسجل، و bloodTypeSource بيقول كده صراحة
      bloodType: donor.bloodType,
      bloodTypeSource: "declared",
      certificateDate: new Date(date),
      aiConsent: hasConsent,
      status: "pending",
    });
  } catch (error) {
    await deleteCertificateFile(uploaded.public_id, uploaded.resource_type);
    throw error; // error.middleware هيرد (مثلاً 400 لو ValidationError)
  }

  // 6) نمسح الشهادة القديمة (لو لسه pending وقت المسح) وملفها
  if (oldPendingPaper) {
    const result = await Paper.deleteOne({
      _id: oldPendingPaper._id,
      status: "pending",
    });
    if (result.deletedCount === 1) {
      await deleteCertificateFile(
        oldPendingPaper.documentPublicId,
        oldPendingPaper.documentResourceType,
      );
    }
  }

  // 7) نبلّغ المستشفى الشريك إن في شهادة مستنياه
  if (hospital.partner && hospital.ownerId) {
    await notify(
      hospital.ownerId,
      "شهادة فصيلة دم جديدة بانتظار تأكيدكم.",
      "/hospital/papers",
    );
  }

  // 8) الرد بنفس الشكل اللي PaperCheckResult مستنيه: { paperId, status, extracted, problems }
  // extracted دايماً null لأن مفيش حاجة اتقرت من الملف فعلاً
  res.status(201).json({
    status: 201,
    message: hospital.partner
      ? "Certificate sent to the hospital"
      : "Certificate saved for manual review",
    data: {
      paperId: paper._id,
      referenceNumber: paper.referenceNumber,
      status: hospital.partner ? "pending_hospital" : "needs_review",
      extracted: null,
      problems: hospital.partner ? [] : ["automated_check_unavailable"],
    },
  });
};

module.exports = upload_certificate;
