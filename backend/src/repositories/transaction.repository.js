const { query } = require('../config/db');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const ALLOWED_SORT_FIELDS = {
  date: 't.transaction_date',
  amount: 't.amount',
  created_at: 't.created_at',
};

/**
 * Shared parameterized query builder for expenses, income, and unified transactions.
 * Always enforces `t.user_id = $1` for strict user-level data isolation.
 */
async function listTransactions(userId, filters = {}) {
  const { page, limit, offset } = parsePagination(filters);
  const conditions = ['t.user_id = $1'];
  const params = [userId];

  if (filters.type) {
    params.push(filters.type);
    conditions.push(`t.type = $${params.length}`);
  }

  if (filters.categoryId) {
    params.push(filters.categoryId);
    conditions.push(`t.category_id = $${params.length}`);
  }

  if (filters.paymentMethod) {
    params.push(filters.paymentMethod);
    conditions.push(`t.payment_method = $${params.length}`);
  }

  if (filters.source) {
    params.push(`%${filters.source}%`);
    conditions.push(`t.source ILIKE $${params.length}`);
  }

  if (filters.startDate) {
    params.push(filters.startDate);
    conditions.push(`t.transaction_date >= $${params.length}`);
  }

  if (filters.endDate) {
    params.push(filters.endDate);
    conditions.push(`t.transaction_date <= $${params.length}`);
  }

  if (filters.minAmount !== undefined && filters.minAmount !== '') {
    params.push(Number(filters.minAmount));
    conditions.push(`t.amount >= $${params.length}`);
  }

  if (filters.maxAmount !== undefined && filters.maxAmount !== '') {
    params.push(Number(filters.maxAmount));
    conditions.push(`t.amount <= $${params.length}`);
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(t.description ILIKE $${idx} OR t.notes ILIKE $${idx} OR t.source ILIKE $${idx} OR COALESCE(c.name, '') ILIKE $${idx})`
    );
  }

  const whereClause = conditions.join(' AND ');
  const sortCol = ALLOWED_SORT_FIELDS[filters.sortBy] || 't.transaction_date';
  const sortDir = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

  const countResult = await query(
    `SELECT COUNT(*)::int AS total
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE ${whereClause}`,
    params
  );

  const listParams = [...params, limit, offset];
  const { rows } = await query(
    `SELECT t.id, t.account_id, t.category_id, t.type, t.amount, t.currency,
            t.transaction_date, t.payment_method, t.source, t.description,
            t.notes, t.receipt_url, t.reference_id, t.created_at, t.updated_at,
            c.name AS category_name, c.icon AS category_icon, c.color AS category_color
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE ${whereClause}
     ORDER BY ${sortCol} ${sortDir}, t.created_at DESC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams
  );

  return {
    items: rows,
    pagination: buildPaginationMeta(countResult.rows[0].total, page, limit),
  };
}

async function findById(userId, id, expectedType = null) {
  const params = [id, userId];
  let typeCondition = '';
  if (expectedType) {
    params.push(expectedType);
    typeCondition = `AND t.type = $${params.length}`;
  }

  const { rows } = await query(
    `SELECT t.id, t.account_id, t.category_id, t.type, t.amount, t.currency,
            t.transaction_date, t.payment_method, t.source, t.description,
            t.notes, t.receipt_url, t.reference_id, t.created_at, t.updated_at,
            c.name AS category_name, c.icon AS category_icon, c.color AS category_color
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.id = $1 AND t.user_id = $2 ${typeCondition}`,
    params
  );
  return rows[0] || null;
}

async function createTransaction(
  {
    userId,
    accountId,
    categoryId = null,
    type,
    amount,
    currency,
    transactionDate,
    paymentMethod = 'cash',
    source = null,
    description = '',
    notes = '',
    receiptUrl = null,
    referenceId = null,
  },
  client = null
) {
  const runner = client || { query };
  const { rows } = await runner.query(
    `INSERT INTO transactions (
       user_id, account_id, category_id, type, amount, currency,
       transaction_date, payment_method, source, description, notes, receipt_url, reference_id
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING id, account_id, category_id, type, amount, currency, transaction_date,
               payment_method, source, description, notes, receipt_url, reference_id,
               created_at, updated_at`,
    [
      userId,
      accountId,
      categoryId,
      type,
      amount,
      currency,
      transactionDate,
      paymentMethod,
      source,
      description,
      notes,
      receiptUrl,
      referenceId,
    ]
  );
  return rows[0];
}

async function updateTransaction(userId, id, expectedType, fields) {
  const updates = [];
  const params = [];

  const fieldMap = {
    amount: 'amount',
    categoryId: 'category_id',
    transactionDate: 'transaction_date',
    paymentMethod: 'payment_method',
    source: 'source',
    description: 'description',
    notes: 'notes',
    receiptUrl: 'receipt_url',
  };

  for (const [key, column] of Object.entries(fieldMap)) {
    if (fields[key] !== undefined) {
      params.push(fields[key]);
      updates.push(`${column} = $${params.length}`);
    }
  }

  if (updates.length === 0) {
    return findById(userId, id, expectedType);
  }

  params.push(id, userId, expectedType);
  const { rows } = await query(
    `UPDATE transactions
     SET ${updates.join(', ')}
     WHERE id = $${params.length - 2} AND user_id = $${params.length - 1} AND type = $${params.length}
     RETURNING id`,
    params
  );

  if (!rows[0]) {
    return null;
  }

  return findById(userId, id, expectedType);
}

async function deleteTransaction(userId, id, expectedType) {
  const { rowCount } = await query(
    `DELETE FROM transactions
     WHERE id = $1 AND user_id = $2 AND type = $3`,
    [id, userId, expectedType]
  );
  return rowCount > 0;
}

module.exports = {
  listTransactions,
  findById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
};
