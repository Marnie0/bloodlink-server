const Hospital = require("../../models/hospital.model");

// Only partner hospitals, and only what a visitor may see.
const get_hospitals = async (req, res) => {
const hospitals = await Hospital.find({ partner: true })
.select("name governorate area")
.sort({ governorate: 1, name: 1 });
res.set("Cache-Control", "public, max-age=300");
res.status(200).json({ status: 200, message: "Hospitals", data: { hospitals } });
};

module.exports = get_hospitals;