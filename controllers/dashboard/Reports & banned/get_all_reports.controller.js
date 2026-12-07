const Report = require("../../../models/report.model.js");
const User = require("../../../models/user.model.js");

const get_all_reports = async (req, res, next) => {
  try {
    const { search = "", status, page = "1", limit = "10" } = req.query;
    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      typeof search !== "string" ||
      search.length > 200 ||
      (status !== undefined &&
        !["open", "dismissed", "warned", "banned"].includes(status)) ||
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
      const users = await User.find({ name: regex }).select("_id");
      filter.$or = [
        { subject: regex },
        { referenceCode: regex },
        { userId: { $in: users.map((user) => user._id) } },
      ];
    }

    const reports = await Report.find(filter)
      .select("referenceCode subject userId priority status createdAt")
      .populate("userId", "name")
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);
    const total = await Report.countDocuments(filter);

    return res.status(200).json({
      status: 200,
      message: "Reports retrieved successfully",
      data: reports,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = get_all_reports;
