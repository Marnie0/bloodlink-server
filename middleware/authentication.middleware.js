const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/user.model");

const authenticate = async (req, res, next) => {
  try {
    const authorization = req.get("Authorization") || "";
    const match = authorization.match(/^Bearer (\S+)$/i);
    if (!match) {
      return res.status(401).json({ status: 401, message: "A Bearer token is required", data: null });
    }
    if (!process.env.JWT_SECRET) {
      return res.status(503).json({ status: 503, message: "Authentication is not configured", data: null });
    }
    let payload;
    try {
      payload = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch (error) {
      return res.status(401).json({ status: 401, message: "Invalid or expired token", data: null });
    }
    const id = payload && (payload.sub || payload.id);
    if (!mongoose.isObjectIdOrHexString(id) || !Number.isFinite(payload.exp)) {
      return res.status(401).json({ status: 401, message: "Invalid token claims", data: null });
    }
    const user = await User.findById(id);
    if (!user) {
      return res.status(401).json({ status: 401, message: "Account no longer exists", data: null });
    }
    if (user.status !== "active") {
      return res.status(403).json({ status: 403, message: "Account is not active", data: null });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = authenticate;
