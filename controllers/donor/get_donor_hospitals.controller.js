const Hospital = require("../../models/hospital.model");

// GET /api/donor/hospitals

const get_donor_hospitals = async (req, res) => {
  const hospitals = await Hospital.find({ status: "approved" })
    .select("name area governorate partner") // الحقول اللي الفرونت محتاجها بس، من غير تليفون ولا رخصة ولا مستندات
    .sort({ partner: -1, name: 1 }); // الشركاء الأول، وبعدين بالاسم

  res.status(200).json({
    status: 200,
    message: "Hospitals",
    data: {
      // id هو اللي الفرونت هيبعته تاني كـ hospitalId وهو بيرفع الشهادة
      hospitals: hospitals.map((hospital) => ({
        id: hospital._id,
        name: hospital.name,
        area: hospital.area,
        governorate: hospital.governorate,
        partner: hospital.partner,
      })),
    },
  });
};

module.exports = get_donor_hospitals;
