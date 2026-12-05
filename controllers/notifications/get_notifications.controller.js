const Notification = require("../../models/notification.model");

const get_notifications = async (req, res) => {
  const [notifications, unread] = await Promise.all([
    Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(20),
    Notification.countDocuments({ userId: req.user._id, read: false }),
  ]);

  res.status(200).json({ status: 200, message: "Notifications", data: { notifications, unread } });
};

module.exports = get_notifications;
