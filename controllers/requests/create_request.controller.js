const mongoose = require("mongoose");
const cloudinary = require("../../config/cloudinary");
const Hospital = require("../../models/hospital.model");
const Request = require("../../models/request.model");
const Paper = require("../../models/paper.model");
const Counter = require("../../models/counter.model");

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
<<<<<<< HEAD
const URGENCY = ["normal", "urgent", "critical"]; // one list for the whole app
=======
const URGENCY = ["normal", "urgent"];
>>>>>>> 37a78f1aac3e0f7316972a9b12f8db09b7e65392
const MAX_UNITS = 6; // same limit as the form

const httpError = (status, message) => Object.assign(new Error(message), { status });

// The browser sets file.mimetype itself, so also check the first bytes of the file.
function looksLikeAllowedFile(buffer) {
  const startsWith = (...bytes) => bytes.every((byte, i) => buffer[i] === byte);
  return (
    startsWith(0xff, 0xd8, 0xff) || // JPG
    startsWith(0x89, 0x50, 0x4e, 0x47) || // PNG
    startsWith(0x25, 0x50, 0x44, 0x46) // PDF
  );
}

// Upload the file from memory (multer memoryStorage) to Cloudinary
function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "bloodlink/papers", resource_type: "auto" },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

// POST /api/requests (multipart/form-data: the fields + a file called "paper")
// requesterId always comes from the login (req.user), never from the body.
const create_request = async (req, res, next) => {
  let uploaded = null;
  try {
    const body = req.body ?? {};
    const hospitalId = typeof body.hospitalId === "string" ? body.hospitalId : "";
    const bloodType = body.bloodType;
    const urgency = body.urgency ?? "normal";
    const patientName = String(body.patientName ?? "").trim();
    const units = Number(body.units);

    if (!req.file) throw httpError(400, "Paper file is required");
    if (!looksLikeAllowedFile(req.file.buffer)) {
      throw httpError(400, "Invalid file type. Only JPG, PNG or PDF are allowed.");
    }
    if (!mongoose.isValidObjectId(hospitalId)) throw httpError(400, "Invalid hospital");
    if (!patientName || patientName.length > 120) throw httpError(400, "Patient name is required");
    if (!BLOOD_TYPES.includes(bloodType)) throw httpError(400, "Invalid blood type");
    if (!Number.isInteger(units) || units < 1 || units > MAX_UNITS) {
      throw httpError(400, `Units must be from 1 to ${MAX_UNITS}`);
    }
    if (!URGENCY.includes(urgency)) throw httpError(400, "Invalid urgency");
    const needed = new Date(body.neededBy);
    if (Number.isNaN(needed.getTime()) || needed <= new Date()) {
      throw httpError(400, "neededBy must be a date in the future");
    }

    const hospital = await Hospital.findById(hospitalId);
    if (!hospital || hospital.status !== "approved") {
      throw httpError(400, "The hospital must exist and be approved");
    }

    // Upload first, outside the transaction, so a slow Cloudinary call never holds the database
    uploaded = await uploadToCloudinary(req.file.buffer);

    const year = new Date().getFullYear();
    const paperNumber = await Counter.next(`paper-${year}`);

    // The request and its paper are created together, or not at all
    const { request, paper } = await mongoose.connection.transaction(async (session) => {
      const [request] = await Request.create(
        [
          {
            requesterId: req.user._id,
            hospitalId: hospital._id,
            patientName,
            bloodType,
            units,
            urgency,
            neededBy: needed,
            governorate: hospital.governorate,
            area: hospital.area,
            // status stays "pending": only an admin or the hospital approves it
          },
        ],
        { session },
      );

      const [paper] = await Paper.create(
        [
          {
            owner: req.user._id,
            hospital: hospital._id,
            request: request._id,
            referenceNumber: `PP-${year}-${String(paperNumber).padStart(6, "0")}`,
            documentType: "blood_request",
            bloodType,
            documentUrl: uploaded.secure_url,
<<<<<<< HEAD
            isUrgent: urgency !== "normal",
=======
            isUrgent: urgency === "urgent",
>>>>>>> 37a78f1aac3e0f7316972a9b12f8db09b7e65392
          },
        ],
        { session },
      );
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
    // If anything failed after the upload, delete the file so it is not left orphaned
    if (uploaded) {
      cloudinary.uploader
        .destroy(uploaded.public_id, { resource_type: uploaded.resource_type })
        .catch(() => {});
    }
    next(error);
  }
};

module.exports = create_request;