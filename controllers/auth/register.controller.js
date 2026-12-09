const bcrypt = require("bcryptjs");
const User = require("../../models/user.model");
const { uploadAvatar, deleteAvatar } = require("../../services/avatar.service");

const SIGNUP_ROLES = ["donor", "requester"];

const badRequest = (res, message) =>
  res.status(400).json({ status: 400, message, data: null });

// The signup page sends { lat, lng } when the user shares their location (it's optional).
// MongoDB's GeoJSON wants [lng, lat]: longitude first.
const isNumberBetween = (value, min, max) =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

const toPoint = (location) => {
  if (location === undefined || location === null) return undefined;
  if (!isNumberBetween(location.lat, -90, 90) || !isNumberBetween(location.lng, -180, 180)) return null;
  return { type: "Point", coordinates: [location.lng, location.lat] };
};

const register = async (req, res) => {
  const { name, email, phone, password, roles, bloodType, governorate, area, terms, location } = req.body;

  if (!name || !email || !phone || !password || !roles || !governorate || !area) {
    return badRequest(res, "All fields are required");
  }

  if (!Array.isArray(roles) || roles.length === 0 || !roles.every((role) => SIGNUP_ROLES.includes(role))) {
    return badRequest(res, "Roles must be donor and/or requester");
  }

  if (roles.includes("donor") && !bloodType) {
    return badRequest(res, "Blood type is required for donors");
  }

  if (terms !== true) {
    return badRequest(res, "You must accept the terms and conditions");
  }

  if (typeof password !== "string" || password.length < 8) {
    return badRequest(res, "Password must be at least 8 characters long");
  }

  const point = toPoint(location);
  if (point === null) {
    return badRequest(res, "Location must have a valid lat and lng");
  }

  // We don't check here if the email or phone is already used.
  // Both are "unique" in the user model, so MongoDB rejects a duplicate with error code 11000,
  // and middleware/error.middleware.js turns that error into a 409 response.
  const hashedPassword = await bcrypt.hash(password, 10);

  // The photo is uploaded only after every field passed, so a wrong form never reaches Cloudinary.
  let avatar = null;
  if (req.file) {
    try {
      avatar = await uploadAvatar(req.file.buffer);
    } catch {
      return res.status(502).json({ status: 502, message: "Could not upload the profile picture", data: null });
    }
  }

  let user;
  try {
    user = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      roles: [...new Set(roles)],
      bloodType,
      governorate,
      area,
      location: point,
      avatarUrl: avatar?.url ?? null,
      termsAcceptedAt: new Date(),
    });
  } catch (error) {
    if (avatar) await deleteAvatar(avatar.publicId);
    throw error;
  }

  res.status(201).json({
    status: 201,
    message: "Account created",
    data: { user },
  });
};

module.exports = register;
