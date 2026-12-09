const Request = require("../../models/request.model");

// GET /api/requests?urgent=1&limit=3  (public, no login)
// Open requests that still need donors, the closest deadline first. The Home "urgent" card uses it.
// Only public fields: no patient name, no requester, no hospital phone or documents.

const MAX_LIMIT = 10;

const get_all_requests = async (req, res) => {
  const limit = Math.min(
    Math.max(Number.parseInt(req.query.limit, 10) || 3, 1),
    MAX_LIMIT,
  );

  // Same "open" as the donor list and the public stats: approved, deadline not passed, units still missing
  const filter = {
    status: "approved",
    neededBy: { $gt: new Date() },
    $expr: { $lt: ["$pledgedUnits", "$units"] },
  };
  if (req.query.urgent === "1")
    filter.urgency = { $in: ["urgent", "critical"] };

  const requests = await Request.find(filter)
    .sort({ neededBy: 1, _id: 1 })
    .limit(limit)
    .select(
      "referenceCode bloodType units pledgedUnits urgency neededBy trust hospitalId",
    )
    .populate("hospitalId", "name area");

  res.set("Cache-Control", "public, max-age=60");
  res.status(200).json({
    status: 200,
    message: "Open requests",
    data: requests
      .filter((request) => request.hospitalId) // hospital deleted: nothing safe to show
      .map((request) => ({
        id: request.referenceCode,
        bloodType: request.bloodType,
        hospital: request.hospitalId.name,
        area: request.hospitalId.area,
        unitsNeeded: request.units,
        unitsPledged: request.pledgedUnits,
        urgency: request.urgency,
        neededBy: request.neededBy,
        trust: request.trust,
      })),
  });
};

module.exports = get_all_requests;
