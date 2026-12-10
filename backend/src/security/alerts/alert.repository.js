const { query } = require('../../config/db');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');

async function findRecentOpenAlert(userId, ruleId, cooldownMinutes = 15) {
  const { rows } = await query(
    `SELECT id
     FROM security_alerts
     WHERE user_id IS NOT DISTINCT FROM $1
       AND rule_id = $2
       AND status = 'open'
       AND created_at >= NOW() - ($3::int * INTERVAL '1 minute')
     LIMIT 1`,
    [userId, ruleId, cooldownMinutes]
  );
  return rows[0] || null;
}

async function createAlert({
  userId = null,
  ruleId,
  severity,
  riskScore,
  title,
  description,
  recommendedResponse,
}) {
  const { rows } = await query(
    `INSERT INTO security_alerts (
       user_id, rule_id, severity, risk_score, title, description, recommended_response
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, user_id, rule_id, severity, risk_score, title, description, recommended_response, status, created_at`,
    [userId, ruleId, severity, riskScore, title, description, recommendedResponse]
  );
  return rows[0];
}

async function listUserAlerts(userId, filters = {}) {
  const { page, limit, offset } = parsePagination(filters);
  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM security_alerts WHERE user_id = $1`,
    [userId]
  );

  const { rows } = await query(
    `SELECT id, rule_id, severity, risk_score, title, description, recommended_response,
            status, acknowledged_at, created_at
     FROM security_alerts
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRes.rows[0].total, page, limit),
  };
}

async function acknowledgeAlert(userId, alertId) {
  const { rows } = await query(
    `UPDATE security_alerts
     SET status = 'acknowledged', acknowledged_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, rule_id, severity, status, acknowledged_at`,
    [alertId, userId]
  );
  return rows[0] || null;
}

module.exports = {
  findRecentOpenAlert,
  createAlert,
  listUserAlerts,
  acknowledgeAlert,
};
