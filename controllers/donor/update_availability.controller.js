const User = require("../../models/user.model");

// PATCH /api/donor/availability  —  body: { available: true }  (US-06)

const update_availability = async (req, res) => {
  // validateAvailability اتأكد قبل كده إن القيمة true أو false
  const { available } = req.body;

  // بنحدث الحقل ده بس، وللمستخدم ده بس (_id من الـ token مش من الـ body)
  // returnDocument: "after" = رجّعلي المستخدم بعد التعديل (نفس اللي في counter.model.js)
  const user = await User.findOneAndUpdate(
    { _id: req.user._id },
    { available },
    { returnDocument: "after" },
  );

  // نادر جداً: الحساب اتمسح بعد ما الـ login اتأكد
  if (!user) {
    return res
      .status(404)
      .json({ status: 404, message: "Donor not found", data: null });
  }

  res.status(200).json({
    status: 200,
    message: available
      ? "You will receive matching requests"
      : "Requests paused",
    data: { available: user.available },
  });
};

module.exports = update_availability;
