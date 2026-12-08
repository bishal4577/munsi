const { query, withTransaction } = require('../config/db');
const { toFixedMoney } = require('../utils/money');

async function getSettings(userId) {
  const { rows } = await query(
    `SELECT s.theme, s.currency, s.date_format, s.email_notifications, s.repayment_reminders,
            a.id AS primary_account_id, a.name AS primary_account_name, a.opening_balance
     FROM user_settings s
     LEFT JOIN accounts a ON a.user_id = s.user_id AND a.is_default = TRUE
     WHERE s.user_id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function updateSettings(userId, payload) {
  return withTransaction(async (client) => {
    const settingUpdates = [];
    const settingParams = [];

    if (payload.theme !== undefined) {
      settingParams.push(payload.theme);
      settingUpdates.push(`theme = $${settingParams.length}`);
    }
    if (payload.currency !== undefined) {
      settingParams.push(payload.currency);
      settingUpdates.push(`currency = $${settingParams.length}`);
    }
    if (payload.dateFormat !== undefined) {
      settingParams.push(payload.dateFormat);
      settingUpdates.push(`date_format = $${settingParams.length}`);
    }
    if (payload.emailNotifications !== undefined) {
      settingParams.push(payload.emailNotifications);
      settingUpdates.push(`email_notifications = $${settingParams.length}`);
    }
    if (payload.repaymentReminders !== undefined) {
      settingParams.push(payload.repaymentReminders);
      settingUpdates.push(`repayment_reminders = $${settingParams.length}`);
    }

    if (settingUpdates.length > 0) {
      settingParams.push(userId);
      await client.query(
        `UPDATE user_settings
         SET ${settingUpdates.join(', ')}
         WHERE user_id = $${settingParams.length}`,
        settingParams
      );
    }

    if (payload.openingBalance !== undefined || payload.currency !== undefined) {
      const accountUpdates = [];
      const accountParams = [];

      if (payload.openingBalance !== undefined) {
        accountParams.push(toFixedMoney(payload.openingBalance));
        accountUpdates.push(`opening_balance = $${accountParams.length}`);
      }
      if (payload.currency !== undefined) {
        accountParams.push(payload.currency);
        accountUpdates.push(`currency = $${accountParams.length}`);
      }

      accountParams.push(userId);
      await client.query(
        `UPDATE accounts
         SET ${accountUpdates.join(', ')}
         WHERE user_id = $${accountParams.length} AND is_default = TRUE`,
        accountParams
      );
    }

    const { rows } = await client.query(
      `SELECT s.theme, s.currency, s.date_format, s.email_notifications, s.repayment_reminders,
              a.id AS primary_account_id, a.name AS primary_account_name, a.opening_balance
       FROM user_settings s
       LEFT JOIN accounts a ON a.user_id = s.user_id AND a.is_default = TRUE
       WHERE s.user_id = $1`,
      [userId]
    );
    return rows[0] || null;
  });
}

module.exports = {
  getSettings,
  updateSettings,
};
