const Notification = require("../models/notification.model");

// The one way to create a notification. Call it after your main action has been saved, e.g.:
// await notify(request.requesterId, "وافق متبرع على طلبك", `/requests/${request.referenceCode}`);
const notify = (userId, text, link = null) => Notification.create({ userId, text, link });

module.exports = notify;
