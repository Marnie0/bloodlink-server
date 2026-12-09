const Donation = require("../../models/donation.model.js");
const Request = require("../../models/request.model.js");
const { canDonateTo } = require("../../constants/compat.js");
const notify = require("../../services/notification.service.js");

const addDonation = async (req, res, next) => {
  try {
    const { requestId } = req.body;
    const donor = req.user;

    // rule: only donors can accept
    if (!donor.roles.includes("donor")) {
      return res.status(403).json({
        status: 403,
        message: "Only donors can accept requests",
        data: null,
      });
    }
    //checking if frontend send a requestId
    if (!requestId) {
      return res
        .status(400)
        .json({ status: 400, message: "requestId is required", data: null });
    }
    //checking if whether the request exists in database
    const request = await Request.findById(requestId);
    if (!request) {
      return res
        .status(404)
        .json({ status: 404, message: "Request not found", data: null });
    }

    // rule: donors can not accept their own request
    if (request.requesterId.equals(donor._id)) {
      return res.status(403).json({
        status: 403,
        message: "You can't accept your own request",
        data: null,
      });
    }

    // rule: the donor's blood type must be compatible
    if (!canDonateTo(donor.bloodType, request.bloodType)) {
      return res.status(400).json({
        status: 400,
        message: "Your blood type isn't compatible with this request",
        data: null,
      });
    }

    // has this donor accepted this request before?
    let donation = await Donation.findOne({ requestId, donorId: donor._id });
    if (donation && donation.status !== "cancelled") {
      const message = Donation.HOLDS_UNIT.includes(donation.status)
        ? "You already accepted this request"
        : "This request is closed for you";
      return res.status(409).json({ status: 409, message, data: null });
    }

    // rules: request approved, deadline not passed, pledges can't go over units (one atomic update)
    // Incrementing pledged nits in request after checking theta pledged units are less than units
    const claimed = await Request.findOneAndUpdate(
      {
        _id: requestId,
        status: "approved",
        neededBy: { $gt: new Date() },
        $expr: { $lt: ["$pledgedUnits", "$units"] },
      },
      { $inc: { pledgedUnits: 1 } },
    );
    if (!claimed) {
      const message =
        request.status !== "approved"
          ? "This request is not open"
          : request.neededBy <= new Date()
            ? "This request has expired"
            : "This request is already full";
      return res.status(409).json({ status: 409, message, data: null });
    }

    try {
      if (donation) {
        // bring back a cancelled donation (the unique index allows one per donor per request)
        donation.status = "pledged";
        donation.donorConfirmed = null;
        donation.requesterConfirmed = null;
        donation.confirmedBy = null;
        donation.validUntil = request.neededBy;
        await donation.save();
      } else {
        donation = await Donation.create({
          requestId,
          donorId: donor._id,
          hospitalId: request.hospitalId,
          validUntil: request.neededBy,
        });
      }
    } catch (err) {
      //decrement the pledged units if donation fails
      await Request.updateOne(
        { _id: requestId },
        { $inc: { pledgedUnits: -1 } },
      ); // give the unit back
      throw err; // a double-tap lands here as a duplicate key (409) via the error middleware
    }

    // tell the requester (the bell in the header)
    await notify(
      request.requesterId,
      "وافق متبرع على طلبك",
      `/requests/${request.referenceCode}`,
    );

    return res
      .status(201)
      .json({ status: 201, message: "Request accepted", data: donation });
  } catch (err) {
    return next(err);
  }
};

module.exports = addDonation;
