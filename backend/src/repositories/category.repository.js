const { query } = require('../config/db');

async function listByUser(userId, { type, includeArchived = false } = {}) {
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (type) {
    params.push(type);
    conditions.push(`type = $${params.length}`);
  }

  if (!includeArchived) {
    conditions.push('is_archived = FALSE');
  }

  const { rows } = await query(
    `SELECT id, name, type, icon, color, is_default, is_archived, created_at, updated_at
     FROM categories
     WHERE ${conditions.join(' AND ')}
     ORDER BY is_default DESC, name ASC`,
    params
  );
  return rows;
}

async function findById(userId, categoryId) {
  const { rows } = await query(
    `SELECT id, user_id, name, type, icon, color, is_default, is_archived, created_at, updated_at
     FROM categories
     WHERE id = $1 AND user_id = $2`,
    [categoryId, userId]
  );
  return rows[0] || null;
}

async function create(userId, { name, type, icon, color }) {
  const { rows } = await query(
    `INSERT INTO categories (user_id, name, type, icon, color, is_default)
     VALUES ($1, $2, $3, $4, $5, FALSE)
     RETURNING id, name, type, icon, color, is_default, is_archived, created_at, updated_at`,
    [userId, name, type, icon, color]
  );
  return rows[0];
}

async function update(userId, categoryId, fields) {
  const updates = [];
  const params = [];

  if (fields.name !== undefined) {
    params.push(fields.name);
    updates.push(`name = $${params.length}`);
  }
  if (fields.icon !== undefined) {
    params.push(fields.icon);
    updates.push(`icon = $${params.length}`);
  }
  if (fields.color !== undefined) {
    params.push(fields.color);
    updates.push(`color = $${params.length}`);
  }
  if (fields.isArchived !== undefined) {
    params.push(fields.isArchived);
    updates.push(`is_archived = $${params.length}`);
  }

  if (updates.length === 0) {
    return findById(userId, categoryId);
  }

  params.push(categoryId, userId);
  const { rows } = await query(
    `UPDATE categories
     SET ${updates.join(', ')}
     WHERE id = $${params.length - 1} AND user_id = $${params.length}
     RETURNING id, name, type, icon, color, is_default, is_archived, created_at, updated_at`,
    params
  );
  return rows[0] || null;
}

async function countReferencedTransactions(userId, categoryId) {
  const { rows } = await query(
    `SELECT COUNT(*)::int AS count
     FROM transactions
     WHERE user_id = $1 AND category_id = $2`,
    [userId, categoryId]
  );
  return rows[0].count;
}

async function archive(userId, categoryId) {
  const { rows } = await query(
    `UPDATE categories
     SET is_archived = TRUE
     WHERE id = $1 AND user_id = $2
     RETURNING id, name, type, icon, color, is_default, is_archived, created_at, updated_at`,
    [categoryId, userId]
  );
  return rows[0] || null;
}

async function remove(userId, categoryId) {
  const { rowCount } = await query(`DELETE FROM categories WHERE id = $1 AND user_id = $2`, [
    categoryId,
    userId,
  ]);
  return rowCount > 0;
}

module.exports = {
  listByUser,
  findById,
  create,
  update,
  countReferencedTransactions,
  archive,
  remove,
};
