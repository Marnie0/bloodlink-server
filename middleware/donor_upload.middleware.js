const multer = require("multer");

// الميدل وير ده بيستقبل ملف شهادة الفصيلة من الفورم (multipart/form-data).
// منفصل عن middleware/upload.middleware.js بتاع الفريق (صور بس، 4 ميجا)
// لأن الشهادة ممكن تبقى PDF وحجمها لحد 5 ميجا، ومش عايزين نغير حاجة تأثر على زمايلنا.

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 ميجا بالبايت
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "application/pdf",
];

// بنفحص أول كام byte في الملف نفسه (اسمهم file signature أو magic bytes).
// ليه؟ لأن نوع الملف اللي المتصفح بيبعته (mimetype) مجرد كلام، أي حد يقدر يغيّره.
// بترجع النوع الحقيقي، أو null لو الملف مش JPG ولا PNG ولا PDF
const getRealFileType = (buffer) => {
  // JPG دايماً بيبدأ بـ FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
    return "image/jpeg";
  // PNG دايماً بيبدأ بـ 89 50 4E 47 (يعني ‰PNG)
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  )
    return "image/png";
  // PDF دايماً بيبدأ بالنص %PDF-
  if (buffer.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  return null;
};

// multer: الملف بيتحفظ في الميموري (req.file.buffer) لحد ما نرفعه على Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (req, file, next) => {
    // أول فحص: النوع اللي المتصفح قاله لازم يكون من المسموح
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      const error = new Error(
        "Invalid file type. Only JPG, PNG or PDF are allowed.",
      );
      error.status = 415;
      return next(error);
    }
    next(null, true);
  },
}).single("file"); // اسم الحقل في الفورم لازم يكون "file"

// ده الميدل وير اللي بنحطه في الراوت. بيشغّل multer، وبعدين يعمل فحوصاتنا
const donorCertificateUpload = (req, res, next) => {
  upload(req, res, (error) => {
    // أخطاء multer نفسه مالهاش status، فبنحدد احنا الـ status عشان error.middleware يرد صح
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          status: 413,
          message: "File is larger than 5 MB",
          data: null,
        });
      } else if (!error.status) {
        error.status = 400;
      }
      return next(error);
    }

    // مفيش ملف خالص
    if (!req.file) {
      return res
        .status(400)
        .json({
          status: 400,
          message: "Certificate file is required",
          data: null,
        });
    }

    // تاني فحص: محتوى الملف الحقيقي لازم يطابق النوع اللي اتقال
    // مثال: ملف نصي اسمه cert.png -> النوع الحقيقي null -> مرفوض
    // "image/jpg" هي نفسها "image/jpeg" فبنوحدهم قبل المقارنة
    const realType = getRealFileType(req.file.buffer);
    const claimedType =
      req.file.mimetype === "image/jpg" ? "image/jpeg" : req.file.mimetype;
    if (realType !== claimedType) {
      return res
        .status(415)
        .json({
          status: 415,
          message: "File content is not a valid JPG, PNG or PDF",
          data: null,
        });
    }

    next();
  });
};

module.exports = donorCertificateUpload;
