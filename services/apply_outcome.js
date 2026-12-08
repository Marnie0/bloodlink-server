const Donation = require("../models/donation.model.js");
const Request = require("../models/request.model.js");

// Call after a donation reaches a final status (donated / no_show / deferred).
module.exports = async function applyOutcomeToRequest(donation) {
  if (donation.status === "donated") {
    // the request is complete once every unit has actually been donated
    const donated = await Donation.countDocuments({
      requestId: donation.requestId,
      status: "donated",
    });
    await Request.updateOne(
      { _id: donation.requestId, status: "approved", units: donated },
      { status: "completed" },
    );
  } else {
    // no_show / deferred free the slot for another donor
    await Request.updateOne(
      { _id: donation.requestId, pledgedUnits: { $gt: 0 } },
      { $inc: { pledgedUnits: -1 } },
    );
  }
};
