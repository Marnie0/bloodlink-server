const Donation = require("../../models/donation.model.js");
const Paper = require("../../models/paper.model.js");
const Request = require("../../models/request.model.js");
const { canDonateTo } = require("../../constants/compat.js");

// Only these hospital fields are ever sent to a donor (never license, documents, email or phone)
const HOSPITAL_FIELDS =
  "referenceCode name area address partner bloodBank hours arrivalSteps location";

// Placeholder until distance is calculated for real (same value for every hospital and donor)
const STATIC_DISTANCE = { km: 2.4, minutes: 12 };

// "سارة إبراهيم" → "سارة إ."
const shortName = (name = "") => {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]}.` : first;
};

// The link can hold the reference code (BL-2026-000123) or the database id
const REFERENCE_CODE = /^BL-\d{4}-\d{6}$/;

const getSingleRequest = async (req, res, next) => {
  try {
    const user = req.user;
    const { id } = req.params;
    const filter = REFERENCE_CODE.test(id)
      ? { referenceCode: id }
      : { _id: id };

    const request = await Request.findOne(filter)
      .populate("hospitalId", HOSPITAL_FIELDS)
      .populate("requesterId", "name phone");
    if (!request) {
      return res
        .status(404)
        .json({ status: 404, message: "Request not found", data: null });
    }

    const isOwner = request.requesterId?._id.equals(user._id) ?? false;

    // unapproved requests are only visible to their owner and admins
    const isOpen = !["pending", "rejected"].includes(request.status);
    if (!isOpen && !isOwner && !user.roles.includes("admin")) {
      return res
        .status(404)
        .json({ status: 404, message: "Request not found", data: null });
    }

    const myDonation = await Donation.findOne({
      requestId: request._id,
      donorId: user._id,
    });
    const accepted = Boolean(
      myDonation && Donation.HOLDS_UNIT.includes(myDonation.status),
    );

    // "أكّدها المستشفى في ..." comes from the approved paper
    const paper =
      request.trust === "verified"
        ? await Paper.findOne({
            request: request._id,
            status: "approved",
          }).select("reviewedAt")
        : null;

    const hospital = request.hospitalId;
    const requester = request.requesterId;
    const coords = hospital?.location?.coordinates;

    const data = {
      id: request.id,
      referenceCode: request.referenceCode,
      status: request.status,
      trust: request.trust,
      paperConfirmedAt: paper?.reviewedAt ?? null,
      bloodType: request.bloodType,
      compatibleWithMe: canDonateTo(user.bloodType, request.bloodType),
      units: request.units,
      pledgedUnits: request.pledgedUnits,
      urgency: request.urgency,
      neededBy: request.neededBy,
      createdAt: request.createdAt,
      reason: request.reason ?? null,
      department: request.department ?? null,

      hospital: hospital && {
        id: hospital.id,
        referenceCode: hospital.referenceCode,
        name: hospital.name,
        area: hospital.area,
        address: hospital.address,
        partner: hospital.partner,

        bloodBank: hospital.partner ? (hospital.bloodBank ?? null) : null,
        hours: hospital.partner
          ? {
              open: hospital.hours?.open ?? null,
              close: hospital.hours?.close ?? null,
            }
          : { open: null, close: null },

        location:
          coords?.length === 2 ? { lat: coords[1], lng: coords[0] } : null,
        distanceKm: STATIC_DISTANCE.km,
        travelMinutes: STATIC_DISTANCE.minutes,
        arrivalSteps: hospital.partner
          ? hospital.arrivalSteps.map((s) => ({ title: s.title, text: s.text }))
          : [],
      },

      // rule: the requester's phone (and full name) only after this donor has accepted
      requester: {
        name: accepted ? requester?.name : shortName(requester?.name),
        relation: request.relation ?? null,
        phone: accepted ? requester?.phone : null,
      },

      // patientName is never sent
      myDonation: myDonation && {
        id: myDonation.id,
        code: myDonation.code,
        status: myDonation.status,
        validUntil: myDonation.validUntil,
        donorConfirmed: myDonation.donorConfirmed,
        requesterConfirmed: myDonation.requesterConfirmed,
        confirmedBy: myDonation.confirmedBy,
        createdAt: myDonation.createdAt,
      },
    };

    return res
      .status(200)
      .json({ status: 200, message: "Request loaded", data });
  } catch (err) {
    return next(err);
  }
};

module.exports = getSingleRequest;
