const mongoose = require("mongoose");
const User = require("../../models/user.model");
const Hospital = require("../../models/hospital.model");
const { httpError, objectId, bodyFields, note, listOptions } = require("../../middleware/dashboard-validation");

const getBans = async (req, res, next) => {
  try {
    const { page, limit, filter } = listOptions(req.query, {
      statuses: ["banned"], searchFields: ["name", "email", "moderationNote"],
    });
    filter.status = "banned";
    const users = await User.find(filter).sort({ moderatedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit);
    const total = await User.countDocuments(filter);
    return res.status(200).json({ status: 200, message: "Banned accounts retrieved", data: users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) { next(error); }
};

const ban = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    bodyFields(req.body, { note: "string" });
    const reason = note(req.body.note);
    const target = await User.findById(id);
    if (!target) throw httpError(404, "User not found");
    if (target.roles.includes("admin")) throw httpError(403, "Admin accounts cannot be moderated here");
    target.status = "banned";
    target.moderationNote = reason;
    target.moderatedBy = req.user._id;
    target.moderatedAt = new Date();
    await target.save();
    return res.status(200).json({ status: 200, message: "Account banned", data: target });
  } catch (error) { next(error); }
};


const unban = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    bodyFields(req.body, { note: "string" });
    const reason = note(req.body.note);
    const user = await mongoose.connection.transaction(async (session) => {
      const target = await User.findById(id).session(session);
      if (!target) throw httpError(404, "User not found");
      if (target.roles.includes("admin")) throw httpError(403, "Admin accounts cannot be moderated here");
      if (target.status !== "banned") throw httpError(409, "This account is not banned");
      target.status = "active";
      if (target.roles.includes("hospital")) {
        const approved = await Hospital.exists({ ownerId: id, status: "approved" }).session(session);
        target.status = approved ? "active" : "pending";
      }
      target.moderationNote = reason;
      target.moderatedBy = req.user._id;
      target.moderatedAt = new Date();
      await target.save({ session });
      return target;
    });
    return res.status(200).json({ status: 200, message: "Account ban removed", data: user });
  } catch (error) { next(error); }
};

module.exports = { getBans, ban, unban };
