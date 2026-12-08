const Hospital = require("../models/hospital.model");

// Use after authenticate. Lets the request through only if the logged-in user
// owns a partner hospital (admin approved it), and puts that hospital on req.hospital.
const partnerHospital = async (req, res, next) => {
  if (!req.user.roles.includes("hospital")) {
    return res.status(403).json({ status: 403, message: "Hospital staff only", data: null });
  }

  const hospital = await Hospital.findOne({ ownerId: req.user._id, partner: true });
  if (!hospital) {
    return res.status(403).json({ status: 403, message: "Your hospital is not an approved partner", data: null });
  }

  req.hospital = hospital;
  next();
};

module.exports = partnerHospital;
