const Request = require("../../models/request.model");
const Paper = require("../../models/paper.model");
const Report = require("../../models/report.model");
const Hospital = require("../../models/hospital.model");
const User = require("../../models/user.model");

async function counts(Model, statuses) {
  const result = { total: await Model.countDocuments({}) };
  for (const status of statuses) {
    result[status] = await Model.countDocuments({ status });
  }
  return result;
}

async function overview(req, res, next) {
  try {
    const requests = await counts(Request, ["pending", "approved", "rejected", "completed", "cancelled"]);
    const papers = await counts(Paper, ["pending", "approved", "rejected"]);
    const reports = await counts(Report, ["open", "dismissed", "warned", "banned"]);
    const hospitals = await counts(Hospital, ["pending", "approved", "rejected"]);
    const bannedUsers = await User.countDocuments({ status: "banned" });
    const paperReviews = await Paper.find({ reviewedAt: { $ne: null } })
      .sort({ reviewedAt: -1 }).limit(5).select("name referenceCode status note reviewedAt reviewedBy");
    const hospitalReviews = await Hospital.find({ reviewedAt: { $ne: null } })
      .sort({ reviewedAt: -1 }).limit(5).select("name referenceCode status note reviewedAt reviewedBy");
    const reportReviews = await Report.find({ reviewedAt: { $ne: null } })
      .sort({ reviewedAt: -1 }).limit(5).select("subject referenceCode status note reviewedAt reviewedBy");
    const recentReviews = [
      ...paperReviews.map((item) => ({ resource: "papers", ...item.toJSON() })),
      ...hospitalReviews.map((item) => ({
        resource: "hospitals",
        ...item.toJSON(),
      })),
      ...reportReviews.map((item) => ({ resource: "reports", ...item.toJSON() })),
    ]
      .sort((a, b) => b.reviewedAt - a.reviewedAt)
      .slice(0, 5);
    const registeredDonors = await User.countDocuments({ roles: "donor" });
    const approvedCertificateUsers = await Paper.distinct("userId", { type: "blood_certificate", status: "approved" });
    const donorsWithApprovedCertificate = await User.countDocuments({ _id: { $in: approvedCertificateUsers }, roles: "donor" });
    return res.status(200).json({
      status: 200,
      message: "Dashboard overview retrieved",
      data: {
        requests,
        papers,
        reports,
        hospitals,
        bannedUsers,
        activeRequests: requests.approved,
        registeredDonors,
        donorsWithApprovedCertificate,
        // Partner verification and first-response events are not recorded yet.
        verifiedDonors: null,
        averageFirstResponseMinutes: null,
        pendingTotal: papers.pending + reports.open + hospitals.pending,
        recentReviews,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = overview;
