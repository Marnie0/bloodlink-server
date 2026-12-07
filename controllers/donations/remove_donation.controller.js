const Donation = require("../../models/donation.model");
const Request = require("../../models/request.model");

const removeDonation = async (req, res, next) => {
  try {
    // rule: only the donor's own donation
    const donation = await Donation.findOne({
      _id: req.params.id,
      donorId: req.user._id,
    });
    if (!donation) {
      return res
        .status(404)
        .json({ status: 404, message: "Donation not found", data: null });
    }

    if (donation.status !== "pledged") {
      return res
        .status(409)
        .json({
          status: 409,
          message: "This donation can no longer be cancelled",
          data: null,
        });
    }

    donation.status = "cancelled"; // soft cancel: the donor can accept again later
    await donation.save();

    await Request.updateOne(
      { _id: donation.requestId, pledgedUnits: { $gt: 0 } },
      { $inc: { pledgedUnits: -1 } },
    );

    return res
      .status(200)
      .json({ status: 200, message: "Donation cancelled", data: donation });
  } catch (err) {
    return next(err);
  }
};

module.exports = removeDonation;
