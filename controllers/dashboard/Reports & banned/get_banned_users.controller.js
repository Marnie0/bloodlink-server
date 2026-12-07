const User = require("../../../models/user.model.js");

const get_banned_users = async (req, res, next) => {
  try {
    const { search = "", page = "1", limit = "10" } = req.query;
    const pageNumber = Number(page);
    const limitNumber = Number(limit);
    if (
      typeof search !== "string" ||
      search.length > 200 ||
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

    const filter = { status: "banned" };
    if (search.trim()) {
      const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(safeSearch, "i");
      filter.$or = [{ name: regex }, { moderationNote: regex }];
      if (/^[a-f0-9]{24}$/i.test(search.trim()))
        filter.$or.push({ _id: search.trim() });
    }

    const users = await User.find(filter)
      .select("name status moderationNote moderatedAt moderatedBy")
      .sort({ moderatedAt: -1, _id: -1 })
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);
    const total = await User.countDocuments(filter);

    return res.status(200).json({
      status: 200,
      message: "Banned accounts retrieved successfully",
      data: users,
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

module.exports = get_banned_users;
