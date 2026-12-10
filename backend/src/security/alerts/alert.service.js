const alertRepository = require('./alert.repository');
const AppError = require('../../utils/AppError');
const env = require('../../config/env');

async function raiseAlert({
  userId = null,
  ruleId,
  severity,
  riskScore,
  title,
  description,
  recommendedResponse,
  cooldownMinutes = 15,
}) {
  try {
    const duplicate = await alertRepository.findRecentOpenAlert(userId, ruleId, cooldownMinutes);
    if (duplicate) {
      return { deduplicated: true, alertId: duplicate.id };
    }

    const alert = await alertRepository.createAlert({
      userId,
      ruleId,
      severity,
      riskScore,
      title,
      description,
      recommendedResponse,
    });
    return { deduplicated: false, alert };
  } catch (err) {
    if (!env.isTest) {
      console.error('[SecurityAlert] Failed to raise alert:', err.message);
    }
    return null;
  }
}

async function getUserAlerts(userId, filters) {
  return alertRepository.listUserAlerts(userId, filters);
}

async function acknowledgeUserAlert(userId, alertId) {
  const updated = await alertRepository.acknowledgeAlert(userId, alertId);
  if (!updated) {
    throw new AppError('Security alert not found', 404, 'ALERT_NOT_FOUND');
  }
  return updated;
}

module.exports = {
  raiseAlert,
  getUserAlerts,
  acknowledgeUserAlert,
};
