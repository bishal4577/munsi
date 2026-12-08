const settingsService = require('../services/settings.service');

async function get(req, res, next) {
  try {
    const settings = await settingsService.getSettings(req.user.id);
    res.status(200).json({ success: true, data: { settings } });
  } catch (error) {
    next(error);
  }
}

async function update(req, res, next) {
  try {
    const settings = await settingsService.updateSettings(req.user.id, req.body);
    res.status(200).json({ success: true, data: { settings } });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  get,
  update,
};
