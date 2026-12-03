const mongoose = require("mongoose");
const User = require("../../models/user.model");
const Hospital = require("../../models/hospital.model");
const Request = require("../../models/request.model");
const Paper = require("../../models/paper.model");
const { httpError, objectId, bodyFields, note, listOptions } = require("../../middleware/dashboard-validation");

const createFields = {
  userId: "id",
  hospitalId: "id",
  requestId: "id",
  name: "string",
  type: "string",
  bloodType: "string",
  documentUrl: "string",
  issue: "string",
  urgent: "boolean",
};
const updateFields = {
  name: "string",
  bloodType: "string",
  documentUrl: "string",
  issue: "string",
  urgent: "boolean",
  status: "string",
  note: "string",
};

async function reference(Model, id, session) {
  const record = await Model.findById(id).session(session);
  if (!record) throw httpError(400, `${Model.modelName} reference does not exist`);
  return record;
}

async function validatePaper(document, { session, creating, previousStatus, input }) {
  await reference(User, document.userId, session);
  await reference(Hospital, document.hospitalId, session);
  if (
    !creating &&
    previousStatus !== "pending" &&
    Object.keys(input).some((key) => !["status", "note"].includes(key))
  ) {
    throw httpError(
      409,
      "Reopen the paper before editing its reviewed contents",
    );
  }
  if (document.type === "blood_certificate" && document.requestId) {
    throw httpError(400, "A blood certificate cannot reference a request");
  }
  if (document.requestId) {
    const request = await reference(Request, document.requestId, session);
    if (
      !request.requesterId.equals(document.userId) ||
      !request.hospitalId.equals(document.hospitalId)
    ) {
      throw httpError(
        400,
        "Paper owner and hospital must match the linked request",
      );
    }
    if (request.bloodType !== document.bloodType)
      throw httpError(400, "Paper blood type must match the request");
    if (["completed", "cancelled"].includes(request.status)) {
      throw httpError(409, "This request is already closed");
    }
  }
}

async function syncPaper(document, { session, creating, previousStatus }) {
  if (
    document.requestId &&
    (creating || previousStatus !== document.status)
  ) {
    await Request.updateOne(
      { _id: document.requestId },
      {
        $set: {
          status: document.status,
          note: document.note || "",
          reviewedBy: document.reviewedBy || null,
          reviewedAt: document.reviewedAt || null,
        },
        $inc: { __v: 1 },
      },
      { session, runValidators: true },
    );
  }
}

async function checkPaperDeletion(document) {
  if (document.status !== "pending")
    throw httpError(409, "Reopen a reviewed paper before deleting it");
}

const getAll = async (req, res, next) => {
  try {
    const { page, limit, filter } = listOptions(req.query, {
      statuses: ["pending", "approved", "rejected"],
      searchFields: ["name", "issue", "referenceCode"],
    });
    if (filter.$or) {
      const searchRegex = filter.$or[0].name;
      const requests = await Request.find({ referenceCode: searchRegex }).select("_id");
      filter.$or.push({ requestId: { $in: requests.map((request) => request._id) } });
    }
    const items = await Paper.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await Paper.countDocuments(filter);
    return res.status(200).json({
      status: 200,
      message: "Paper list retrieved",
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
    const document = await Paper.findById(id);
    if (!document) {
      return res.status(404).json({ status: 404, message: "Paper not found", data: null });
    }
    return res.status(200).json({ status: 200, message: "Paper retrieved", data: document });
  } catch (error) {
    next(error);
  }
};

const create = async (req, res, next) => {
  try {
    const input = bodyFields(req.body, createFields);
    const result = await mongoose.connection.transaction(async (session) => {
      const document = new Paper(input);
      document.referenceCode = "PP-" + document._id.toString().toUpperCase();
      await document.validate();
      await validatePaper(document, { session, input, creating: true });
      await document.save({ session });
      await syncPaper(document, { session, creating: true, user: req.user });
      return document;
    });
    return res.status(201).json({ status: 201, message: "Paper created", data: result });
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
      const document = await Paper.findById(id).session(session);
      if (!document) throw httpError(404, "Paper not found");
      const previousStatus = document.status;
      Object.assign(document, input);
      if (Object.hasOwn(input, "status")) {
        document.note = note(input.note);
        document.reviewedBy = req.user._id;
        document.reviewedAt = new Date();
      }
      await document.validate();
      await validatePaper(document, { session, input, previousStatus, creating: false });
      await document.save({ session });
      await syncPaper(document, { session, previousStatus, creating: false, user: req.user });
      return document;
    });
    return res.status(200).json({ status: 200, message: "Paper updated", data: result });
  } catch (error) {
    next(error);
  }
};

const remove = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    const document = await Paper.findById(id);
    if (!document) throw httpError(404, "Paper not found");
    await checkPaperDeletion(document);
    await document.deleteOne();
    return res.status(200).json({ status: 200, message: "Paper deleted", data: null });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAll, getOne, create, update, remove };
