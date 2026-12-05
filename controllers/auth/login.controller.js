const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../../models/user.model");

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

const login = async (req, res) => {
  const { email, password } = req.body;

  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return res.status(400).json({ status: 400, message: "Email and password are required", data: null });
  }

  const user = await User.findOne({ email }).select("+password");
  const passwordMatches = user ? await bcrypt.compare(password, user.password) : false;

  if (!passwordMatches) {
    return res.status(401).json({ status: 401, message: "Invalid email or password", data: null });
  }

  if (user.status !== "active") {
    return res.status(403).json({ status: 403, message: `Your account is ${user.status}`, data: null });
  }

  const token = jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" });

  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SEVEN_DAYS,
  });

  res.status(200).json({ status: 200, message: "Logged in", data: { user } });
};

module.exports = login;
