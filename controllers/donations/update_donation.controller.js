const Donation = require("../../models/donation.model.js");
const Request = require("../../models/request.model.js");
const applyOutcomeToRequest = require("../../services/apply_outcome.js");

const updateDonation = async (req, res, next) => {
  try {
    const { outcome } = req.body;
    if (!Donation.OUTCOMES.includes(outcome)) {
      return res.status(400).json({
        status: 400,
        message: "outcome must be donated, no_show or deferred",
        data: null,
      });
    }

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res
        .status(404)
        .json({ status: 404, message: "Donation not found", data: null });
    }

    const request = await Request.findById(donation.requestId).populate(
      "hospitalId",
      "partner",
    );
    if (!request) {
      return res
        .status(404)
        .json({ status: 404, message: "Request not found", data: null });
    }
    //checking whether the logged in user is the donor or the requester to this donation
    const isDonor = donation.donorId.equals(req.user._id); // own donation
    const isRequester = request.requesterId.equals(req.user._id); // answer on a donation to their own request
    if (!isDonor && !isRequester) {
      // not yours, don't reveal it exists
      return res
        .status(404)
        .json({ status: 404, message: "Donation not found", data: null });
    }

    if (donation.status !== "pledged") {
      return res.status(409).json({
        status: 409,
        message: "This donation is already closed",
        data: null,
      });
    }

    // partner hospitals record outcomes themselves (code or QR), so self-confirm is blocked
    if (request.hospitalId?.partner) {
      return res.status(403).json({
        status: 403,
        message: "Partner hospitals record the outcome themselves",
        data: null,
      });
    }

    if (isDonor) {
      if (outcome !== "donated") {
        return res.status(400).json({
          status: 400,
          message: "Donors can only confirm that they donated",
          data: null,
        });
      }
      // TODO: "تبرعتُ بالفعل" is disabled until the meeting time. That rule isn't agreed yet; check it here.
      donation.donorConfirmed = outcome;
    } else {
      donation.requesterConfirmed = outcome;
    }

    const changed = donation.settle(); // true when both sides agree (or the requester closes it)
    await donation.save();
    if (changed) await applyOutcomeToRequest(donation);

    return res
      .status(200)
      .json({ status: 200, message: "Donation updated", data: donation });
  } catch (err) {
    return next(err);
  }
};

module.exports = updateDonation;
