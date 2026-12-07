const User = require("../../models/user.model");
const Request = require("../../models/request.model");
const Hospital = require("../../models/hospital.model");
const Donation = require("../../models/donation.model");

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const get_public_stats = async (req, res) => {
  // "Active" = donors can see it now: approved, and its date hasn't passed yet
  const active = { status: "approved", neededBy: { $gt: new Date() } };
  const [donors, verifiedDonorIds, activeRequests, partnerHospitals, byType] =
    await Promise.all([
      User.countDocuments({ roles: "donor", status: "active" }),
      // a donor is "verified" once a hospital confirmed one of their donations
      Donation.distinct("donorId", {
        status: "donated",
        confirmedBy: "hospital",
      }),
      Request.countDocuments(active),
      Hospital.countDocuments({ partner: true }),
      Request.aggregate([
        { $match: active },
        { $group: { _id: "$bloodType", count: { $sum: 1 } } },
      ]),
    ]);
  // All 8 types, so a type with no requests shows 0 instead of being missing
  const activeByType = Object.fromEntries(BLOOD_TYPES.map((type) => [type, 0]));
  for (const row of byType) activeByType[row._id] = row.count;
  res.set("Cache-Control", "public, max-age=60");
  res.status(200).json({
    status: 200,
    message: "Public stats",
    data: {
      donors,
      verifiedDonors: verifiedDonorIds.length,
      activeRequests,
      partnerHospitals,
      activeByType,
    },
  });
};
module.exports = get_public_stats;
