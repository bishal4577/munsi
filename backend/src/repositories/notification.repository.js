const { query } = require('../config/db');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

async function listByUser(userId, filters = {}) {
  const { page, limit, offset } = parsePagination(filters);
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (filters.unreadOnly === 'true') {
    conditions.push('is_read = FALSE');
  }

  const whereClause = conditions.join(' AND ');
  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM notifications WHERE ${whereClause}`,
    params
  );

  const { rows } = await query(
    `SELECT id, type, title, message, reference_id, is_read, created_at, updated_at
     FROM notifications
     WHERE ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countRes.rows[0].total, page, limit),
  };
}

async function markAsRead(userId, notificationId) {
  const { rows } = await query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE id = $1 AND user_id = $2
     RETURNING id, type, title, message, reference_id, is_read, created_at, updated_at`,
    [notificationId, userId]
  );
  return rows[0] || null;
}

async function markAllAsRead(userId) {
  await query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`, [
    userId,
  ]);
}

module.exports = {
  listByUser,
  markAsRead,
  markAllAsRead,
};
