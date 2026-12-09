const Donation = require("../../models/donation.model.js");
const Request = require("../../models/request.model.js");

// The link can hold the reference code (BL-2026-000123) or the database id
const REFERENCE_CODE = /^BL-\d{4}-\d{6}$/;

const getRequestDonations = async (req, res, next) => {
  try {
    const { id } = req.params;
    const filter = REFERENCE_CODE.test(id)
      ? { referenceCode: id }
      : { _id: id };
    const request = await Request.findOne(filter).select(
      "requesterId status units pledgedUnits neededBy",
    );
    if (!request) {
      return res
        .status(404)
        .json({ status: 404, message: "Request not found", data: null });
    }

    // rule: only the owner of the request
    if (!request.requesterId.equals(req.user._id)) {
      return res.status(403).json({
        status: 403,
        message: "Only the request owner can see this list",
        data: null,
      });
    }

    const donations = await Donation.find({
      requestId: request._id,
      status: { $ne: "cancelled" },
    })
      .sort({ createdAt: 1 })
      .populate("donorId", "name bloodType phone");

    return res.status(200).json({
      status: 200,
      message: "Donations loaded",
      data: {
        status: request.status, // the page shows its "expired" state from this
        units: request.units,
        pledgedUnits: request.pledgedUnits,
        neededBy: request.neededBy,
        donations: donations.map((d) => ({
          id: d.id,
          code: d.code,
          status: d.status,
          createdAt: d.createdAt,
          // FR-17: the requester sees the phone only of donors who accepted (cancelled ones are filtered out above)
          donor: {
            name: d.donorId?.name,
            bloodType: d.donorId?.bloodType,
            phone: d.donorId?.phone,
          },
          donorConfirmed: d.donorConfirmed,
          requesterConfirmed: d.requesterConfirmed,
        })),
      },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = getRequestDonations;
