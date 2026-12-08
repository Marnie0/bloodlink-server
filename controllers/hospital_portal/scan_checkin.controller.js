const findOpenAppointment = require("./find_appointment");
const { toAppointment } = require("./appointment");

// POST /api/hospital/checkins/scan { code }
// The code comes from the donor's QR (a QR scanner types it like a keyboard) or is typed by hand.
// Nothing is changed here: it only shows the staff who is in front of them.
const scan_checkin = async (req, res) => {
  const { donation, error } = await findOpenAppointment(req.body?.code, req.hospital._id);
  if (error) {
    const [status, message] = error;
    return res.status(status).json({ status, message, data: donation ? toAppointment(donation) : null });
  }

  res.status(200).json({ status: 200, message: "Appointment found", data: toAppointment(donation) });
};

module.exports = scan_checkin;
