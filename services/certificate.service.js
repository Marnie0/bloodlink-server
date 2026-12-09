const cloudinary = require("../config/cloudinary");
const Counter = require("../models/counter.model");

// الملف ده فيه الحاجات اللي تخص "ملف" شهادة الفصيلة على Cloudinary + رقم الشهادة.
//
// ليه مش بنستخدم services/upload_document.js؟
// لأنه بيرفع الملف "public": أي حد معاه اللينك يفتحه. ده ينفع لجواب المستشفى،
// لكن شهادة الفصيلة ورقة طبية لازم تفضل خاصة (FR-11).
// فبنستخدم نفس config/cloudinary بس بـ type: "authenticated"، يعني اللينك مايفتحش من غير توقيع.

// بترفع الملف اللي multer حاطه في الميموري (req.file.buffer) وبترجع بيانات الملف من Cloudinary
// نفس فكرة upload_document.js بالظبط، الفرق الوحيد type: "authenticated"
const uploadPrivateCertificate = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "auto", type: "authenticated" }, // auto = صور و PDF
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });

// بتمسح الملف من Cloudinary (لو حفظ الـ Paper فشل، أو المتبرع رفع شهادة أحدث)
// لو المسح فشل مش بنوقع الطلب كله، بنكتب الخطأ في الـ console بس
const deleteCertificateFile = async (publicId, resourceType) => {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, type: "authenticated" });
  } catch (error) {
    console.error("Could not delete certificate file", publicId, error.message);
  }
};

// لينك موقّع بيفتح الشهادة لمدة 10 دقايق بس.
// ده للأدمن عشان يشوف الشهادة وهو بيراجعها (بيستخدمه viewableUrl تحت)
const getCertificateLink = (paper) => {
  if (!paper.documentPublicId) return null; // ورقة قديمة اترفعت public قبل الشغل ده
  const tenMinutesFromNow = Math.floor(Date.now() / 1000) + 10 * 60; // Cloudinary عايز الوقت بالثواني
  return cloudinary.utils.private_download_url(paper.documentPublicId, paper.documentFormat, {
    resource_type: paper.documentResourceType,
    type: "authenticated",
    expires_at: tenMinutesFromNow,
  });
};

// رقم الشهادة اللي بيظهر للمستشفى والأدمن: BC-2026-000001
// نفس طريقة رقم الموعد في donation.model.js (Counter.next بيزوّد الرقم مرة واحدة حتى لو طلبين في نفس اللحظة)
const nextCertificateNumber = async () => {
  const year = new Date().getFullYear();
  const number = await Counter.next(`certificate-${year}`);
  return `BC-${year}-${String(number).padStart(6, "0")}`;
};

// The link the admin page opens: a certificate is private, so it gets a signed 10-minute link.
// Any other paper (a request paper) is public on Cloudinary and keeps its own link.
const viewableUrl = (paper) =>
  (paper.documentType === "blood_certificate" && getCertificateLink(paper)) || paper.documentUrl;

module.exports = {
  viewableUrl,
  uploadPrivateCertificate,
  deleteCertificateFile,
  getCertificateLink,
  nextCertificateNumber,
};
