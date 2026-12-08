const AppError = require('../utils/AppError');
const notificationRepository = require('../repositories/notification.repository');

async function listNotifications(userId, filters) {
  return notificationRepository.listByUser(userId, filters);
}

async function markRead(userId, notificationId) {
  const updated = await notificationRepository.markAsRead(userId, notificationId);
  if (!updated) {
    throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
  }
  return updated;
}

async function markAllRead(userId) {
  await notificationRepository.markAllAsRead(userId);
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
};
