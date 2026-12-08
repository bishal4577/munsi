const AppError = require('../utils/AppError');
const settingsRepository = require('../repositories/settings.repository');

async function getSettings(userId) {
  const settings = await settingsRepository.getSettings(userId);
  if (!settings) {
    throw new AppError('Settings not found', 404, 'SETTINGS_NOT_FOUND');
  }
  return settings;
}

async function updateSettings(userId, payload) {
  return settingsRepository.updateSettings(userId, payload);
}

module.exports = {
  getSettings,
  updateSettings,
};
