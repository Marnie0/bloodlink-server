const Donation = require("../../models/donation.model");
const { APPOINTMENT_CODE } = require("./appointment");

// Shared by scan and outcome: finds a donation by its code AT THIS HOSPITAL and checks it
// can still be recorded. Returns { donation } or { error: [status, message] }.
async function findOpenAppointment(rawCode, hospitalId) {
  const code = String(rawCode ?? "").trim().toUpperCase();
  if (!APPOINTMENT_CODE.test(code)) return { error: [400, "Invalid appointment code"] };

  // Another hospital's code answers exactly like a wrong code: staff only see their own donors.
  const donation = await Donation.findOne({ code, hospitalId })
    .populate("donorId", "name bloodType")
    .populate("requestId", "referenceCode bloodType");
  if (!donation) return { error: [404, "No appointment with this code at your hospital"] };

  if (donation.status !== "pledged") return { error: [409, "This donation is already recorded"], donation };
  if (donation.validUntil <= new Date()) return { error: [410, "This appointment has expired"], donation };

  return { donation };
}

module.exports = findOpenAppointment;
