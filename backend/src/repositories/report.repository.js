const { query } = require('../config/db');

async function getTransactionsForReport(userId, type, { startDate, endDate } = {}) {
  const conditions = ['t.user_id = $1', 't.type = $2'];
  const params = [userId, type];

  if (startDate) {
    params.push(startDate);
    conditions.push(`t.transaction_date >= $${params.length}`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`t.transaction_date <= $${params.length}`);
  }

  const { rows } = await query(
    `SELECT t.id, t.transaction_date, t.amount, t.currency, t.payment_method,
            t.source, t.description, COALESCE(c.name, 'Uncategorized') AS category_name
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY t.transaction_date DESC, t.created_at DESC`,
    params
  );
  return rows;
}

async function getCategoryBreakdown(userId, type, { startDate, endDate } = {}) {
  const conditions = ['t.user_id = $1', 't.type = $2'];
  const params = [userId, type];

  if (startDate) {
    params.push(startDate);
    conditions.push(`t.transaction_date >= $${params.length}`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`t.transaction_date <= $${params.length}`);
  }

  const { rows } = await query(
    `SELECT COALESCE(c.name, 'Uncategorized') AS category_name,
            COALESCE(SUM(t.amount), 0) AS total_amount,
            COUNT(t.id)::int AS count
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE ${conditions.join(' AND ')}
     GROUP BY COALESCE(c.name, 'Uncategorized')
     ORDER BY total_amount DESC`,
    params
  );
  return rows;
}

module.exports = {
  getTransactionsForReport,
  getCategoryBreakdown,
};
