const mongoose = require("mongoose");
const User = require("../../models/user.model");
const Hospital = require("../../models/hospital.model");
const Request = require("../../models/request.model");
const Paper = require("../../models/paper.model");
const { httpError, objectId, bodyFields, note, listOptions } = require("../../middleware/dashboard-validation");

const createFields = {
  ownerId: "id",
  name: "string",
  governorate: "string",
  area: "string",
  address: "string",
  contact: "string",
  email: "string",
  phone: "string",
  license: "string",
  documentUrl: "string",
};
const updateFields = {
  name: "string",
  governorate: "string",
  area: "string",
  address: "string",
  contact: "string",
  email: "string",
  phone: "string",
  license: "string",
  documentUrl: "string",
  status: "string",
  note: "string",
};

async function reference(Model, id, session) {
  const record = await Model.findById(id).session(session);
  if (!record) throw httpError(400, `${Model.modelName} reference does not exist`);
  return record;
}

async function validateHospital(document, { session }) {
  const owner = await reference(User, document.ownerId, session);
  if (!owner.roles.includes("hospital") || owner.roles.includes("admin")) {
    throw httpError(
      400,
      "The owner must be a hospital account without the admin role",
    );
  }
  if (document.status === "approved" && owner.status === "banned") {
    throw httpError(409, "A banned hospital account cannot be approved");
  }
}

async function syncHospital(document, { session }) {
  // Approval and account activation commit together; a rejection never lifts a ban.
  await User.updateOne(
    { _id: document.ownerId, status: { $ne: "banned" } },
    {
      $set: { status: document.status === "approved" ? "active" : "pending" },
    },
    { session, runValidators: true },
  );
}

async function checkHospitalDeletion(document, { session }) {
  const request = await Request.exists({ hospitalId: document._id }).session(
    session,
  );
  const paper = await Paper.exists({ hospitalId: document._id }).session(
    session,
  );
  if (request || paper)
    throw httpError(409, "This hospital has linked requests or papers");
}

async function syncHospitalDeletion(document, { session }) {
  await User.updateOne(
    { _id: document.ownerId, status: { $ne: "banned" } },
    { $set: { status: "pending" } },
    { session, runValidators: true },
  );
}

const getAll = async (req, res, next) => {
  try {
    const { page, limit, filter } = listOptions(req.query, {
      statuses: ["pending", "approved", "rejected"],
      searchFields: ["name", "governorate", "area", "license", "contact", "referenceCode"],
    });
    const items = await Hospital.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);
    const total = await Hospital.countDocuments(filter);
    return res.status(200).json({
      status: 200,
      message: "Hospital list retrieved",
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
    const document = await Hospital.findById(id);
    if (!document) {
      return res.status(404).json({ status: 404, message: "Hospital not found", data: null });
    }
    return res.status(200).json({ status: 200, message: "Hospital retrieved", data: document });
  } catch (error) {
    next(error);
  }
};

const create = async (req, res, next) => {
  try {
    const input = bodyFields(req.body, createFields);
    const result = await mongoose.connection.transaction(async (session) => {
      const document = new Hospital(input);
      document.referenceCode = "HP-" + document._id.toString().toUpperCase();
      await document.validate();
      await validateHospital(document, { session, input, creating: true });
      await document.save({ session });
      await syncHospital(document, { session, creating: true, user: req.user });
      return document;
    });
    return res.status(201).json({ status: 201, message: "Hospital created", data: result });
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
      const document = await Hospital.findById(id).session(session);
      if (!document) throw httpError(404, "Hospital not found");
      const previousStatus = document.status;
      Object.assign(document, input);
      if (Object.hasOwn(input, "status")) {
        document.note = note(input.note);
        document.reviewedBy = req.user._id;
        document.reviewedAt = new Date();
      }
      await document.validate();
      await validateHospital(document, { session, input, previousStatus, creating: false });
      await document.save({ session });
      await syncHospital(document, { session, previousStatus, creating: false, user: req.user });
      return document;
    });
    return res.status(200).json({ status: 200, message: "Hospital updated", data: result });
  } catch (error) {
    next(error);
  }
};

const remove = async (req, res, next) => {
  try {
    const id = objectId(req.params.id);
    await mongoose.connection.transaction(async (session) => {
      const document = await Hospital.findById(id).session(session);
      if (!document) throw httpError(404, "Hospital not found");
      await checkHospitalDeletion(document, { session });
      await document.deleteOne({ session });
      await syncHospitalDeletion(document, { session });
    });
    return res.status(200).json({ status: 200, message: "Hospital deleted", data: null });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAll, getOne, create, update, remove };
