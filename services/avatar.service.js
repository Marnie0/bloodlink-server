const cloudinary = require("../config/cloudinary");

// Profile pictures are public images (they show in the user's own header).
// Cloudinary crops them to a 256×256 square around the face before saving,
// so we never store a big original photo.
const uploadAvatar = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "bloodlink/avatars",
        resource_type: "image",
        transformation: [{ width: 256, height: 256, crop: "fill", gravity: "face" }],
      },
      (error, result) => (error ? reject(error) : resolve({ url: result.secure_url, publicId: result.public_id })),
    );
    stream.end(buffer);
  });

// Used when the account couldn't be saved after the upload (for example a used email),
// so no photo stays on Cloudinary without an owner. A failed delete only logs.
const deleteAvatar = async (publicId) => {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (error) {
    console.error("Could not delete avatar", publicId, error.message);
  }
};

module.exports = { uploadAvatar, deleteAvatar };
