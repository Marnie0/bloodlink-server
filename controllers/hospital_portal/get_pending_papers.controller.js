const Paper = require("../../models/paper.model");

// GET /api/hospital/papers: papers issued by THIS hospital that wait for its confirmation,
// oldest first (US-15). Staff compare the reference number and the name with their own records,
// so the paper image itself isn't sent.
const get_pending_papers = async (req, res) => {
  const papers = await Paper.find({ hospital: req.hospital._id, status: "pending" })
    .sort({ createdAt: 1 })
    .populate("owner", "name")
    .populate("request", "referenceCode patientName department units urgency");

  res.status(200).json({
    status: 200,
    message: "Pending papers",
    data: {
      papers: papers.map((paper) => {
        const isRequest = paper.documentType === "blood_request";
        return {
          id: paper._id,
          referenceNumber: paper.referenceNumber,
          kind: isRequest ? "request" : "certificate",
          // a request paper carries the patient's name; a certificate carries the donor's
          nameOnPaper: isRequest ? (paper.request?.patientName ?? null) : (paper.owner?.name ?? null),
          bloodType: paper.bloodType,
          department: isRequest ? (paper.request?.department ?? null) : null,
          units: isRequest ? (paper.request?.units ?? null) : null,
          urgency: isRequest ? (paper.request?.urgency ?? null) : null,
          requestCode: isRequest ? (paper.request?.referenceCode ?? null) : null,
          submittedAt: paper.createdAt,
        };
      }),
    },
  });
};

module.exports = get_pending_papers;
