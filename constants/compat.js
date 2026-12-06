// red-cell compatibility used for MATCHING only (the hospital always decides medically)
const CAN_DONATE_TO = Object.freeze({
  "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
  "O+": ["O+", "A+", "B+", "AB+"],
  "A-": ["A-", "A+", "AB-", "AB+"],
  "A+": ["A+", "AB+"],
  "B-": ["B-", "B+", "AB-", "AB+"],
  "B+": ["B+", "AB+"],
  "AB-": ["AB-", "AB+"],
  "AB+": ["AB+"],
});

const canDonateTo = (donor, patient) =>
  CAN_DONATE_TO[donor]?.includes(patient) ?? false;

module.exports = { CAN_DONATE_TO, canDonateTo };
