const bcrypt = require("bcryptjs");
const User = require("../../models/user.model");
const Hospital = require("../../models/hospital.model");
const uploadDocument = require("../../services/upload_document");

const badRequest = (res, message) => res.status(400).json({ status: 400, message, data: null });

const text = (value) => (typeof value === "string" ? value.trim() : "");

// POST /api/hospitals/applications (multipart/form-data, public)
// Creates the staff account (pending) and the hospital (pending). Both stay inactive
// until an admin approves the hospital in the dashboard (FR-04).
const apply_hospital = async (req, res) => {
  const body = req.body || {};
  const hospitalName = text(body.hospitalName);
  const licenseNumber = text(body.licenseNumber);
  const contactName = text(body.contactName);
  const email = text(body.email).toLowerCase();
  const phone = text(body.phone);
  const governorate = text(body.governorate);
  const area = text(body.area) || governorate;
  const address = text(body.address);
  const password = typeof body.password === "string" ? body.password : "";

  if (!hospitalName || !licenseNumber || !contactName || !email || !phone || !governorate || !address) {
    return badRequest(res, "All fields are required");
  }
  if (password.length < 8) {
    return badRequest(res, "Password must be at least 8 characters long");
  }
  if (body.terms !== "true") {
    return badRequest(res, "You must accept the terms and conditions");
  }
  if (!req.file) {
    return badRequest(res, "The official letter is required");
  }

  // The account first: a used email or phone fails here (409) before anything is uploaded.
  const user = await User.create({
    name: contactName,
    email,
    phone,
    password: await bcrypt.hash(password, 10),
    roles: ["hospital"],
    status: "pending",
    governorate,
    area,
    termsAcceptedAt: new Date(),
  });

  try {
    const documentUrl = await uploadDocument(req.file.buffer, "bloodlink/hospital-letters");
    const hospital = await Hospital.create({
      ownerId: user._id,
      name: hospitalName,
      governorate,
      area,
      address,
      contact: contactName,
      email,
      phone,
      license: licenseNumber,
      documentUrl,
    });

    res.status(201).json({
      status: 201,
      message: "Application received",
      data: { id: hospital.referenceCode, status: hospital.status },
    });
  } catch (error) {
    // No half-made applications: without a hospital, the account is useless, so remove it.
    await User.deleteOne({ _id: user._id });
    throw error;
  }
};

module.exports = apply_hospital;
