const mongoose = require("mongoose");
const User = require("../../models/user.model");
const Hospital = require("../../models/hospital.model");
const Request = require("../../models/request.model");
const Paper = require("../../models/paper.model");
const Report = require("../../models/report.model");
const { httpError, objectId, bodyFields, note, listOptions } = require("../../middleware/dashboard-validation");

const createFields = {
  requesterId: "id",
  hospitalId: "id",
  patientName: "string",
  bloodType: "string",
  units: "number",
  urgency: "string",
  neededBy: "date",
  governorate: "string",
  area: "string",
};
const updateFields = {
  hospitalId: "id",
  patientName: "string",
  bloodType: "string",
  units: "number",
  urgency: "string",
  neededBy: "date",
  governorate: "string",
  area: "string",
  status: "string",
  note: "string",
};

async function reference(Model, id, session) {
  const record = await Model.findById(id).session(session);
  if (!record) throw httpError(400, `${Model.modelName} reference does not exist`);
  return record;
}

async function validateRequest(document, { session, input, previousStatus }) {
  await reference(User, document.requesterId, session);
  const hospital = await reference(Hospital, document.hospitalId, session);
  if (hospital.status !== "approved")
    throw httpError(409, "The hospital must be approved first");
  const linkedPaper = await Paper.exists({ requestId: document._id }).session(
    session,
  );
  if (
    Object.hasOwn(input, "status") &&
    ["pending", "approved", "rejected"].includes(input.status) &&
    linkedPaper
  ) {
    throw httpError(
      409,
      "Review the linked paper to change this request's review status",
    );
  }
  if (
    linkedPaper &&
    ["hospitalId", "bloodType"].some((field) => document.isModified(field))
  ) {
    throw httpError(
      409,
      "Remove the linked paper before changing the hospital or blood type",
    );
  }
  if (
    input.status === "completed" &&
    previousStatus !== "approved" &&
    previousStatus !== "completed"
  ) {
    throw httpError(409, "Only an approved request can be completed");
  }
  if (document.isModified("neededBy") && document.neededBy <= new Date()) {
    throw httpError(400, "neededBy must be in the future");
  }
}

async function checkRequestDeletion(document, { session }) {
  const paper = await Paper.exists({ requestId: document._id }).session(
    session,
  );
  const report = await Report.exists({ requestId: document._id }).session(
    session,
  );
  if (paper || report)
    throw httpError(
      409,
      "Remove linked papers and reports before deleting the request",
    );
}

const getAll = async (req, res, next) => {
  try {
    const { page, limit, filter } = listOptions(req.query, {
      statuses: ["pending", "approved", "rejected", "completed", "cancelled"],
      searchFields: ["patientName", "governorate", "area", "referenceCode"],
    });
    const items = await Request.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await Request.countDocuments(filter);
    return res.status(200).json({
      status: 200,
      message: "Request list retrieved",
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
    const document = await Request.findById(id);
    if (!document) {
      return res.status(404).json({ status: 404, message: "Request not found", data: null });
    }
    return res.status(200).json({ status: 200, message: "Request retrieved", data: document });
  } catch (error) {
    next(error);
  }
};

const create = async (req, res, next) => {
  try {
    const input = bodyFields(req.body, createFields);
    const document = new Request(input);
    document.referenceCode = "BL-" + document._id.toString().toUpperCase();
    await document.validate();
    await validateRequest(document, { session: null, input, creating: true });
    await document.save();
    return res.status(201).json({ status: 201, message: "Request created", data: document });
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
      const document = await Request.findById(id).session(session);
      if (!document) throw httpError(404, "Request not found");
      const previousStatus = document.status;
      Object.assign(document, input);
      if (Object.hasOwn(input, "status")) {
        document.note = note(input.note);
        document.reviewedBy = req.user._id;
        document.reviewedAt = new Date();
      }
      await document.validate();
      await validateRequest(document, { session, input, previousStatus, creating: false });
      await document.save({ session });
      return document;
    });
    return res.status(200).json({ status: 200, message: "Request updated", data: result });
  } catch (error) {
    next(error);
  }
};

const remove = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    await mongoose.connection.transaction(async (session) => {
      const document = await Request.findById(id).session(session);
      if (!document) throw httpError(404, "Request not found");
      await checkRequestDeletion(document, { session });
      await document.deleteOne({ session });
    });
    return res.status(200).json({ status: 200, message: "Request deleted", data: null });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAll, getOne, create, update, remove };
