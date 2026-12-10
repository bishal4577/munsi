const { query } = require('../../config/db');

async function createIncident({
  title,
  severity = 'high',
  status = 'open',
  affectedUserId = null,
  summary,
  containmentActions = [],
}) {
  const result = await query(
    `INSERT INTO security_incidents (
       title, severity, status, affected_user_id, summary, containment_actions
     ) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      title,
      severity,
      status,
      affectedUserId,
      summary,
      JSON.stringify(containmentActions),
    ]
  );
  return result.rows[0];
}

async function listIncidents({ status, limit = 50 } = {}) {
  const params = [];
  const clauses = [];

  if (status) {
    params.push(status);
    clauses.push(`status = $${params.length}`);
  }

  params.push(Math.min(Number(limit) || 50, 200));
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const result = await query(
    `SELECT * FROM security_incidents ${whereSql} ORDER BY created_at DESC LIMIT $${params.length}`,
    params
  );
  return result.rows;
}

module.exports = {
  createIncident,
  listIncidents,
};
