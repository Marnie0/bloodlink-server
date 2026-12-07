const Notification = require("../../models/notification.model");

const mark_all_read = async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, read: false }, { read: true });

  res.status(200).json({ status: 200, message: "All marked as read", data: null });
};

module.exports = mark_all_read;
