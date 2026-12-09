const Paper = require("../../../models/paper.model.js");
const { viewableUrl } = require("../../../services/certificate.service");
const User = require("../../../models/user.model.js");
require("../../../models/hospital.model.js");

const get_all_papers = async (req, res, next) => {
  try {
    // 1. Receive Query Parameters
    const { search = "", status, type, page = "1", limit = "10" } = req.query;

    // 2. Validate Query Parameters
    if (
      typeof search !== "string" ||
      search.length > 200 ||
      (status !== undefined &&
        !["pending", "approved", "rejected"].includes(status)) ||
      (type !== undefined &&
        !["blood_request", "blood_certificate"].includes(type))
    ) {
      return res.status(400).json({
        status: 400,
        message: "Invalid query parameters",
        data: null,
      });
    }

    // 3. Filtering
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (type) {
      filter.documentType = type;
    }

    // 4. Search
    if (search.trim()) {
      const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      const searchRegex = new RegExp(safeSearch, "i");

      const users = await User.find({
        name: searchRegex,
      }).select("_id");

      const userIds = users.map((user) => user._id);

      filter.$or = [
        { referenceNumber: searchRegex },
        { owner: { $in: userIds } },
      ];
    }

    // 5. Pagination
    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      !Number.isSafeInteger(pageNumber) ||
      !Number.isSafeInteger(limitNumber) ||
      pageNumber < 1 ||
      limitNumber < 1 ||
      limitNumber > 100 ||
      !Number.isSafeInteger((pageNumber - 1) * limitNumber)
    ) {
      return res.status(400).json({
        status: 400,
        message: "Invalid pagination values",
        data: null,
      });
    }

    const skip = (pageNumber - 1) * limitNumber;

    // 6. Get Papers
    const papers = await Paper.find(filter)
      .populate("owner", "name")
      .populate("hospital", "name")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limitNumber);

    // 7. Count Documents
    const total = await Paper.countDocuments(filter);

    // 8. Response
    return res.status(200).json({
      status: 200,
      message: "Papers retrieved successfully",
      // certificates are private files: give the admin a signed link that opens
      data: papers.map((paper) => ({ ...paper.toJSON(), documentUrl: viewableUrl(paper) })),
      pagination: {
        total: total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = get_all_papers;
