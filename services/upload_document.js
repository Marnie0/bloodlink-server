const cloudinary = require("../config/cloudinary");

// Uploads a file kept in memory by multer (req.file.buffer) to Cloudinary
// and returns its https URL. resource_type "auto" accepts both images and PDFs.
const uploadDocument = (buffer, folder) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "auto" },
      (error, result) => (error ? reject(error) : resolve(result.secure_url)),
    );
    stream.end(buffer);
  });

module.exports = uploadDocument;
