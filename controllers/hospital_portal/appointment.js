// The shape every hospital-portal route uses for one donation (an "appointment").
// Only what the staff need to identify the donor at the desk: no phone, no email, no ids.
const toAppointment = (donation) => ({
  code: donation.code,
  status: donation.status,
  donor: donation.donorId ? { name: donation.donorId.name, bloodType: donation.donorId.bloodType } : null,
  request: donation.requestId
    ? { referenceCode: donation.requestId.referenceCode, bloodType: donation.requestId.bloodType }
    : null,
  validUntil: donation.validUntil,
  confirmedAt: donation.confirmedAt ?? null,
});

// AP-2026-000001: "AP", the year, 6 digits (from the donation model)
const APPOINTMENT_CODE = /^AP-\d{4}-\d{6}$/;

module.exports = { toAppointment, APPOINTMENT_CODE };
