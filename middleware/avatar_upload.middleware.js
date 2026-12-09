const multer = require("multer");

// Receives the optional profile picture at signup.
// With a photo, the signup page sends multipart/form-data: the file in "avatar",
// and the other fields as one JSON text in "data" (a form can't send arrays or true/false).
// Without a photo it sends plain JSON, and multer lets that request pass untouched.

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png"];

const reply = (res, status, message) => res.status(status).json({ status, message, data: null });

// The first bytes show the real type: the browser's mimetype is only what the client claims.
const isRealImage = (buffer, mimetype) => {
  const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  return mimetype === "image/png" ? isPng : isJpg;
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (req, file, next) => {
    if (!ALLOWED_TYPES.includes(file.mimetype)) {
      return next(Object.assign(new Error("Profile picture must be JPG or PNG"), { status: 415 }));
    }
    next(null, true);
  },
}).single("avatar");

const avatarUpload = (req, res, next) => {
  upload(req, res, (error) => {
    if (error) {
      if (error.code === "LIMIT_FILE_SIZE") return reply(res, 413, "Profile picture is larger than 2 MB");
      if (!error.status) error.status = 400;
      return next(error);
    }

    if (req.is("multipart/form-data")) {
      try {
        req.body = JSON.parse(req.body.data);
      } catch {
        return reply(res, 400, "Signup data must be sent as JSON in the data field");
      }
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return reply(res, 400, "Signup data must be sent as JSON in the data field");
      }
    }

    if (req.file && !isRealImage(req.file.buffer, req.file.mimetype)) {
      return reply(res, 415, "Profile picture is not a valid JPG or PNG");
    }

    next();
  });
};

module.exports = avatarUpload;
