const { Notification } = require('../models');

async function listUserNotifications(userId) {
  const rows = await Notification.find({ user: userId }).sort({ createdAt: -1 }).limit(50).lean();
  return rows.map((r) => ({
    id: r._id.toString(),
    title: r.title,
    message: r.message,
    type: r.type,
    referenceType: r.referenceType,
    referenceId: r.referenceId,
    isRead: Boolean(r.isRead),
    createdAt: r.createdAt,
  }));
}

async function markRead(userId, id) {
  await Notification.updateOne({ _id: id, user: userId }, { $set: { isRead: true } });
}

async function markAllRead(userId) {
  await Notification.updateMany({ user: userId }, { $set: { isRead: true } });
}

module.exports = { listUserNotifications, markRead, markAllRead };
