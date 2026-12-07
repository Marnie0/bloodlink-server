const Request = require("../../models/request.model");

const REF = /^BL-\d{4}-\d{6}$/;

const get_request_status = async (req, res) => {
    res.set("Cache-Control", "no-store");

    const ref = req.params.ref.trim().toUpperCase();
    if (!REF.test(ref)) {
        return res.status(400).json({ status: 400, message: "Invalid reference code", data:null});
    }

    const request = await Request.findOne({ referenceCode: ref }).select("referenceCode status bloodType units pledgedUnits hospitalId")
    .populate("hospitalId", "name");

    if (!request) {
        return res.status(404).json({ status: 404, message: "Request not found", data:null});
    }

    res.status(200).json({ status: 200, message: "Request status", data: { referenceCode: request.referenceCode,
        status: request.status,
        bloodType: request.bloodType,
        units: request.units,
        pledgedUnits: request.pledgedUnits,
        hospital: request.hospitalId?{ name: request.hospitalId.name }: null
     }, });
};

module.exports = get_request_status;