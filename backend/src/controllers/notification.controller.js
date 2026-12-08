const notificationService = require('../services/notification.service');

async function list(req, res, next) {
  try {
    const result = await notificationService.listNotifications(req.user.id, req.query);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

async function markRead(req, res, next) {
  try {
    const notification = await notificationService.markRead(req.user.id, req.params.id);
    res.status(200).json({ success: true, data: { notification } });
  } catch (error) {
    next(error);
  }
}

async function markAllRead(req, res, next) {
  try {
    await notificationService.markAllRead(req.user.id);
    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  list,
  markRead,
  markAllRead,
};
