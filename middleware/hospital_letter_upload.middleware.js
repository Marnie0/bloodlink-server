const multer = require("multer");

// The official letter of a hospital application: the field is called "document" in the form.
// Same types and 4 MB limit the join page allows (images or a PDF); Vercel refuses bigger bodies anyway.
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, next) => {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      const error = new Error("Invalid file type. Only JPG, PNG, WEBP or PDF are allowed.");
      error.status = 400;
      return next(error);
    }
    next(null, true);
  },
}).single("document");

// Turns multer's own errors into the status codes the client knows (413 too big, 400 otherwise),
// instead of letting them fall through as a 500.
const hospitalLetterUpload = (req, res, next) => {
  upload(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      error.status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    }
    next(error);
  });
};

module.exports = hospitalLetterUpload;
