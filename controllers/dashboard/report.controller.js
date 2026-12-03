const mongoose = require("mongoose");
const User = require("../../models/user.model");
const Request = require("../../models/request.model");
const Report = require("../../models/report.model");
const { httpError, objectId, bodyFields, note, listOptions } = require("../../middleware/dashboard-validation");

const createFields = {
  userId: "id",
  reporterId: "id",
  requestId: "id",
  subject: "string",
  category: "string",
  priority: "string",
  details: "string",
  evidence: "string",
};
const updateFields = {
  subject: "string",
  category: "string",
  priority: "string",
  details: "string",
  evidence: "string",
  status: "string",
  note: "string",
};

async function reference(Model, id, session) {
  const record = await Model.findById(id).session(session);
  if (!record) throw httpError(400, `${Model.modelName} reference does not exist`);
  return record;
}

async function validateReport(document, { session }) {
  const target = await reference(User, document.userId, session);
  await reference(User, document.reporterId, session);
  if (document.requestId)
    await reference(Request, document.requestId, session);
  if (["banned", "warned"].includes(document.status) && target.roles.includes("admin")) {
    throw httpError(403, "Admin accounts cannot be moderated here");
  }
}

async function syncReport(document, { session, previousStatus, user }) {
  if (
    ["banned", "warned"].includes(document.status) &&
    previousStatus !== document.status
  ) {
    const fields = {
      moderationNote: document.note,
      moderatedBy: user._id,
      moderatedAt: new Date(),
    };
    if (document.status === "banned") fields.status = "banned";
    await User.updateOne(
      { _id: document.userId },
      { $set: fields },
      { session, runValidators: true },
    );
  }
}

const getAll = async (req, res, next) => {
  try {
    const { page, limit, filter } = listOptions(req.query, {
      statuses: ["open", "dismissed", "warned", "banned"],
      searchFields: ["subject", "details", "evidence", "referenceCode"],
    });
    if (filter.$or) {
      const searchRegex = filter.$or[0].subject;
      const matchingUsers = await User.find({ $or: [{ name: searchRegex }, { email: searchRegex }] }).select("_id");
      filter.$or.push({ userId: { $in: matchingUsers.map((user) => user._id) } });
    }
    const items = await Report.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await Report.countDocuments(filter);
    return res.status(200).json({
      status: 200,
      message: "Report list retrieved",
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    next(error);
  }
};

const getOne = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    const document = await Report.findById(id);
    if (!document) {
      return res.status(404).json({ status: 404, message: "Report not found", data: null });
    }
    return res.status(200).json({ status: 200, message: "Report retrieved", data: document });
  } catch (error) {
    next(error);
  }
};

const create = async (req, res, next) => {
  try {
    const input = bodyFields(req.body, createFields);
    const document = new Report(input);
    document.referenceCode = "RP-" + document._id.toString().toUpperCase();
    await document.validate();
    await validateReport(document, { session: null, input, creating: true });
    await document.save();
    return res.status(201).json({ status: 201, message: "Report created", data: document });
  } catch (error) {
    next(error);
  }
};

const update = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    const input = bodyFields(req.body, updateFields);
    if (Object.hasOwn(input, "note") && !Object.hasOwn(input, "status")) {
      throw httpError(400, "Send a status with the review note");
    }
    const result = await mongoose.connection.transaction(async (session) => {
      const document = await Report.findById(id).session(session);
      if (!document) throw httpError(404, "Report not found");
      const previousStatus = document.status;
      Object.assign(document, input);
      if (Object.hasOwn(input, "status")) {
        document.note = note(input.note);
        document.reviewedBy = req.user._id;
        document.reviewedAt = new Date();
      }
      await document.validate();
      await validateReport(document, { session, input, previousStatus, creating: false });
      await document.save({ session });
      await syncReport(document, { session, previousStatus, creating: false, user: req.user });
      return document;
    });
    return res.status(200).json({ status: 200, message: "Report updated", data: result });
  } catch (error) {
    next(error);
  }
};

const remove = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    const document = await Report.findById(id);
    if (!document) throw httpError(404, "Report not found");
    await document.deleteOne();
    return res.status(200).json({ status: 200, message: "Report deleted", data: null });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAll, getOne, create, update, remove };
