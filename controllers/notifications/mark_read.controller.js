const Notification = require("../../models/notification.model");

const mark_read = async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { read: true },
    { returnDocument: "after" },
  );

  if (!notification) {
    return res.status(404).json({ status: 404, message: "Notification not found", data: null });
  }

  res.status(200).json({ status: 200, message: "Marked as read", data: { notification } });
};

module.exports = mark_read;
