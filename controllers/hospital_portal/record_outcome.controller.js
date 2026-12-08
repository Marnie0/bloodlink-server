const Donation = require("../../models/donation.model");
const applyOutcomeToRequest = require("../../services/apply_outcome");
const notify = require("../../services/notification.service");
const findOpenAppointment = require("./find_appointment");
const { toAppointment } = require("./appointment");

// What the donor reads in the bell after the hospital records the outcome (no_show: nothing)
const DONOR_MESSAGE = {
  donated: "شكراً لك! سجّل المستشفى تبرعك، وأصبحت متبرعاً موثّقاً.",
  deferred: "قرّر الفريق الطبي تأجيل تبرعك اليوم. هذا قرار طبي طبيعي، وشكراً لحضورك.",
};

// POST /api/hospital/checkins/:code/outcome { outcome: "donated" | "deferred" | "no_show" } (FR-19)
// The hospital's word is final: no donor or requester confirmation is needed.
const record_outcome = async (req, res) => {
  const { outcome } = req.body || {};
  if (!Donation.OUTCOMES.includes(outcome)) {
    return res.status(400).json({ status: 400, message: "outcome must be donated, deferred or no_show", data: null });
  }

  const { donation, error } = await findOpenAppointment(req.params.code, req.hospital._id);
  if (error) {
    const [status, message] = error;
    return res.status(status).json({ status, message, data: donation ? toAppointment(donation) : null });
  }

  donation.recordByHospital(outcome);
  await donation.save(); // two staff saving the same code at once: the second gets 409 (optimisticConcurrency)
  await applyOutcomeToRequest(donation); // completes the request, or frees the unit for another donor

  if (DONOR_MESSAGE[outcome]) {
    await notify(donation.donorId._id, DONOR_MESSAGE[outcome], "/donor/history");
  }

  res.status(200).json({ status: 200, message: "Outcome recorded", data: toAppointment(donation) });
};

module.exports = record_outcome;
