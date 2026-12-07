const User = require("../../../models/user.model.js");
const Request = require("../../../models/request.model.js");
const Paper = require("../../../models/paper.model.js");
const Report = require("../../../models/report.model.js");
const Hospital = require("../../../models/hospital.model.js");
const ModerationAction = require("../../../models/moderation_action.model.js");

const get_overview = async (req, res, next) => {
  try {
    // 1. Dashboard counters (approved requests are treated as active).
    const [
      activeRequests,
      registeredDonors,
      openReports,
      bannedUsers,
      pendingPapers,
      pendingHospitals,
    ] = await Promise.all([
      Request.countDocuments({ status: "approved" }),
      User.countDocuments({ roles: "donor" }),
      Report.countDocuments({ status: "open" }),
      User.countDocuments({ status: "banned" }),
      Paper.countDocuments({ status: "pending" }),
      Hospital.countDocuments({ status: "pending" }),
    ]);

    // 2. Latest pending papers and latest recorded admin decisions.
    const [
      latestPendingPapers,
      reviewedPapers,
      reviewedReports,
      reviewedHospitals,
      unbans,
    ] = await Promise.all([
      Paper.find({ status: "pending" })
        .select(
          "owner hospital referenceNumber documentType isUrgent reviewReason status createdAt",
        )
        .populate("owner", "name")
        .populate("hospital", "name")
        .sort({ createdAt: -1, _id: -1 })
        .limit(3),
      Paper.find({
        status: { $in: ["approved", "rejected"] },
        reviewedAt: { $type: "date" },
      })
        .select("owner referenceNumber documentType status reviewedAt")
        .populate("owner", "name")
        .sort({ reviewedAt: -1, _id: -1 })
        .limit(3),
      Report.find({
        status: { $in: ["dismissed", "warned", "banned"] },
        reviewedAt: { $type: "date" },
      })
        .select("userId referenceCode subject status reviewedAt")
        .populate("userId", "name")
        .sort({ reviewedAt: -1, _id: -1 })
        .limit(3),
      Hospital.find({
        status: { $in: ["approved", "rejected"] },
        reviewedAt: { $type: "date" },
      })
        .select("name referenceCode status reviewedAt")
        .sort({ reviewedAt: -1, _id: -1 })
        .limit(3),
      ModerationAction.find({ action: "unban", createdAt: { $type: "date" } })
        .select("userId action createdAt")
        .populate("userId", "name")
        .sort({ createdAt: -1, _id: -1 })
        .limit(3),
    ]);

    // 3. Give all activity items a common shape, then sort by date.
    // Warn/ban decisions already appear in reports, so only unbans are
    // taken from ModerationAction to avoid displaying the same action twice.
    const recentActions = [
      ...reviewedPapers.map((paper) => ({
        id: paper._id,
        entityId: paper._id,
        type: "paper",
        action: paper.status,
        name: paper.owner?.name || null,
        referenceNumber: paper.referenceNumber,
        documentType: paper.documentType,
        date: paper.reviewedAt,
      })),
      ...reviewedReports.map((report) => ({
        id: report._id,
        entityId: report._id,
        type: "report",
        action: report.status,
        name: report.userId?.name || null,
        referenceNumber: report.referenceCode || null,
        subject: report.subject,
        date: report.reviewedAt,
      })),
      ...reviewedHospitals.map((hospital) => ({
        id: hospital._id,
        entityId: hospital._id,
        type: "hospital",
        action: hospital.status,
        name: hospital.name,
        referenceNumber: hospital.referenceCode || null,
        date: hospital.reviewedAt,
      })),
      ...unbans.map((entry) => ({
        id: entry._id,
        entityId: entry.userId?._id || null,
        type: "user",
        action: "unban",
        name: entry.userId?.name || null,
        date: entry.createdAt,
      })),
    ];
    recentActions.sort((a, b) => new Date(b.date) - new Date(a.date));

    // 4. Only these two values are illustrative, not calculated metrics.
    return res.status(200).json({
      status: 200,
      message: "Dashboard overview retrieved successfully",
      data: {
        statistics: {
          activeRequests,
          registeredDonors,
          openReports,
          bannedUsers,
          averageFirstResponseMinutes: 12,
          verifiedDonors: 1206,
        },
        needsAttention: {
          pendingPapers,
          openReports,
          pendingHospitals,
          total: pendingPapers + openReports + pendingHospitals,
        },
        latestPendingPapers,
        recentActions: recentActions.slice(0, 3),
        demoFields: ["averageFirstResponseMinutes", "verifiedDonors"],
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = get_overview;
