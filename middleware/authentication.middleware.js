const jwt = require("jsonwebtoken");
const User = require("../models/user.model");

const unauthorized = (res, message) =>
  res.status(401).json({ status: 401, message, data: null });

const authenticate = async (req, res, next) => {
  const token = req.cookies.token;

  if (!token) {
    return unauthorized(res, "Please log in");
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return unauthorized(res, "Session expired, please log in again");
  }

  const user = await User.findById(payload.sub);

  if (!user) {
    return unauthorized(res, "Please log in");
  }

  if (user.status !== "active") {
    return res.status(403).json({ status: 403, message: `Your account is ${user.status}`, data: null });
  }

  req.user = user;
  next();
};

module.exports = authenticate;
