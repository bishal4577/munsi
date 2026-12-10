const { query } = require('../../config/db');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');

async function insertAuditLog({
  eventType,
  severity,
  userId = null,
  sessionId = null,
  ipAddress = null,
  userAgent = null,
  resourceType = null,
  ruleId = null,
  outcome = 'recorded',
  correlationId = null,
  metadata = {},
}) {
  const { rows } = await query(
    `INSERT INTO security_audit_logs (
       event_type, severity, user_id, session_id, ip_address, user_agent,
       resource_type, rule_id, outcome, correlation_id, metadata
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
     RETURNING id, event_type, severity, user_id, outcome, created_at`,
    [
      eventType,
      severity,
      userId,
      sessionId,
      ipAddress,
      userAgent,
      resourceType,
      ruleId,
      outcome,
      correlationId,
      JSON.stringify(metadata || {}),
    ]
  );
  return rows[0];
}

async function listUserAuditLogs(userId, filters = {}) {
  const { page, limit, offset } = parsePagination(filters);
  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM security_audit_logs WHERE user_id = $1`,
    [userId]
  );

  const { rows } = await query(
    `SELECT id, event_type, severity, ip_address, resource_type, rule_id, outcome, correlation_id, created_at
     FROM security_audit_logs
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

module.exports = {
  insertAuditLog,
  listUserAuditLogs,
};
