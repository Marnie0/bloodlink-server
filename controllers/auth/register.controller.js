const bcrypt = require("bcryptjs");
const User = require("../../models/user.model");

const SIGNUP_ROLES = ["donor", "requester"];

const badRequest = (res, message) =>
  res.status(400).json({ status: 400, message, data: null });

const register = async (req, res) => {
  const { name, email, phone, password, roles, bloodType, governorate, area, terms } = req.body;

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

  // We don't check here if the email or phone is already used.
  // Both are "unique" in the user model, so MongoDB rejects a duplicate with error code 11000,
  // and middleware/error.middleware.js turns that error into a 409 response.
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    phone,
    password: hashedPassword,
    roles: [...new Set(roles)],
    bloodType,
    governorate,
    area,
    termsAcceptedAt: new Date(),
  });

  res.status(201).json({
    status: 201,
    message: "Account created",
    data: { user },
  });
};

module.exports = register;
