const { query } = require('../config/db');

async function getPrimaryAccount(userId, client = null) {
  const runner = client || { query };
  const { rows } = await runner.query(
    `SELECT id, user_id, name, currency, opening_balance, is_default
     FROM accounts
     WHERE user_id = $1 AND is_default = TRUE
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

module.exports = {
  getPrimaryAccount,
};
