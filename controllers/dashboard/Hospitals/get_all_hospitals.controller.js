const Hospital = require("../../../models/hospital.model.js");

const get_all_hospitals = async (req, res, next) => {
  try {
    const { search = "", status, page = "1", limit = "10" } = req.query;
    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      typeof search !== "string" ||
      search.length > 200 ||
      (status !== undefined &&
        !["pending", "approved", "rejected"].includes(status)) ||
      typeof page !== "string" ||
      typeof limit !== "string" ||
      !Number.isSafeInteger(pageNumber) ||
      !Number.isSafeInteger(limitNumber) ||
      pageNumber < 1 ||
      limitNumber < 1 ||
      limitNumber > 100 ||
      !Number.isSafeInteger((pageNumber - 1) * limitNumber)
    ) {
      return res
        .status(400)
        .json({ status: 400, message: "Invalid query parameters", data: null });
    }

    const filter = {};
    if (status) filter.status = status;
    if (search.trim()) {
      const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(safeSearch, "i");
      filter.$or = [
        { name: regex },
        { governorate: regex },
        { area: regex },
        { referenceCode: regex },
      ];
    }

    const hospitals = await Hospital.find(filter)
      .select(
        "referenceCode name governorate area contact email status createdAt",
      )
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);
    const total = await Hospital.countDocuments(filter);
    const totalApplications = await Hospital.countDocuments();
    const pending = await Hospital.countDocuments({ status: "pending" });
    const approved = await Hospital.countDocuments({ status: "approved" });

    return res.status(200).json({
      status: 200,
      message: "Hospitals retrieved successfully",
      data: hospitals,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber),
      },
      statistics: { total: totalApplications, pending, approved },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = get_all_hospitals;
