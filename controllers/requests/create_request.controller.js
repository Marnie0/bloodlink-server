const mongoose = require("mongoose");
const cloudinary = require("../../config/cloudinary");
const Hospital = require("../../models/hospital.model");
const Request = require("../../models/request.model");
const Paper = require("../../models/paper.model");
const { httpError } = require("../../middleware/dashboard-validation");

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const URGENCY = ["normal", "urgent"];
const MAX_UNITS = 6;

// رفع الملف من الذاكرة (multer memoryStorage) لـ Cloudinary
function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "bloodlink/papers", resource_type: "auto" },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

// POST /api/requests (multipart: الحقول + ملف اسمه "paper")
const create_request = async (req, res, next) => {
  let uploaded = null;
  try {
    const { hospitalId, bloodType, urgency = "normal", neededBy } = req.body;
    const patientName = String(req.body.patientName ?? "").trim();
    const units = Number(req.body.units);

    if (!req.file) throw httpError(400, "Paper file is required");
    if (!mongoose.isValidObjectId(hospitalId)) throw httpError(400, "Invalid hospital");
    if (!patientName || patientName.length > 120) throw httpError(400, "Patient name is required");
    if (!BLOOD_TYPES.includes(bloodType)) throw httpError(400, "Invalid blood type");
    if (!Number.isInteger(units) || units < 1 || units > MAX_UNITS) {
      throw httpError(400, `Units must be from 1 to ${MAX_UNITS}`);
    }
    if (!URGENCY.includes(urgency)) throw httpError(400, "Invalid urgency");
    const needed = new Date(neededBy);
    if (Number.isNaN(needed.getTime()) || needed <= new Date()) {
      throw httpError(400, "neededBy must be a date in the future");
    }

    const hospital = await Hospital.findById(hospitalId);
    if (!hospital || hospital.status !== "approved") {
      throw httpError(400, "The hospital must exist and be approved");
    }

    // الرفع قبل الـ transaction علشان الاتصال بـ Cloudinary ميمسكش قاعدة البيانات
    uploaded = await uploadToCloudinary(req.file.buffer);

    const { request, paper } = await mongoose.connection.transaction(async (session) => {
      const [request] = await Request.create(
        [
          {
            requesterId: req.user._id, // مستخدم  dashboard اللي بيعمل الطلب
            hospitalId: hospital._id,
            patientName,
            bloodType,
            units,
            urgency,
            neededBy: needed,
          },
        ],
        { session },
      );
      const paper = new Paper({
        userId: req.user._id,
        hospitalId: hospital._id,
        requestId: request._id,
        name: patientName,
        type: "blood_request",
        bloodType,
        documentUrl: uploaded.secure_url,
        urgent: urgency === "urgent",
      });
      paper.referenceCode = "PP-" + paper._id.toString().toUpperCase();
      await paper.save({ session });
      return { request, paper };
    });

    return res.status(201).json({
      status: 201,
      message: "Request created",
      data: {
        request: {
          id: request.id,
          referenceCode: request.referenceCode,
          status: request.status,
          trust: request.trust,
        },
        paper: { id: paper.id, status: paper.status },
        hospital: { name: hospital.name, area: hospital.area, partner: hospital.partner },
      },
    });
  } catch (error) {
    // لو الـ transaction فشل بعد الرفع، امسح الملف علشان ميفضلش يتيم
    if (uploaded) {
      cloudinary.uploader
        .destroy(uploaded.public_id, { resource_type: uploaded.resource_type })
        .catch(() => {});
    }
    next(error);
  }
};

module.exports = create_request;