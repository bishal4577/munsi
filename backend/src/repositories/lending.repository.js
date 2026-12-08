const { query } = require('../config/db');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

function computeEffectiveStatus(record) {
  if (!record) return record;
  const remaining = Number(record.remaining_amount);
  const original = Number(record.original_amount);
  let status = record.status;

  if (remaining === 0) {
    status = 'paid';
  } else if (
    record.expected_repayment_date &&
    new Date(record.expected_repayment_date) < new Date(new Date().toISOString().slice(0, 10))
  ) {
    status = 'overdue';
  } else if (remaining < original) {
    status = 'partially_paid';
  } else {
    status = 'pending';
  }

  return { ...record, status };
}

async function listByUser(userId, filters = {}) {
  const { page, limit, offset } = parsePagination(filters);
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (filters.status) {
    if (filters.status === 'overdue') {
      conditions.push(`remaining_amount > 0 AND expected_repayment_date < CURRENT_DATE`);
    } else {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    const idx = params.length;
    conditions.push(
      `(borrower_name ILIKE $${idx} OR COALESCE(borrower_contact, '') ILIKE $${idx})`
    );
  }

  const whereClause = conditions.join(' AND ');
  const countRes = await query(
    `SELECT COUNT(*)::int AS total FROM lending_records WHERE ${whereClause}`,
    params
  );

  const { rows } = await query(
    `SELECT id, account_id, contact_id, borrower_name, borrower_contact,
            original_amount, remaining_amount, currency, lending_date,
            expected_repayment_date, status, notes, created_at, updated_at
     FROM lending_records
     WHERE ${whereClause}
     ORDER BY lending_date DESC, created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  return {
    items: rows.map(computeEffectiveStatus),
    pagination: buildPaginationMeta(countRes.rows[0].total, page, limit),
  };
}

async function findById(userId, id, client = null, { forUpdate = false } = {}) {
  const runner = client || { query };
  const lockClause = forUpdate ? 'FOR UPDATE' : '';
  const { rows } = await runner.query(
    `SELECT id, user_id, account_id, contact_id, borrower_name, borrower_contact,
            original_amount, remaining_amount, currency, lending_date,
            expected_repayment_date, status, notes, created_at, updated_at
     FROM lending_records
     WHERE id = $1 AND user_id = $2
     ${lockClause}`,
    [id, userId]
  );
  return rows[0] ? computeEffectiveStatus(rows[0]) : null;
}

async function listRepayments(userId, lendingRecordId) {
  const { rows } = await query(
    `SELECT id, lending_record_id, amount, repayment_date, payment_method, notes, created_at
     FROM lending_repayments
     WHERE user_id = $1 AND lending_record_id = $2
     ORDER BY repayment_date DESC, created_at DESC`,
    [userId, lendingRecordId]
  );
  return rows;
}

async function createRecord(
  {
    userId,
    accountId,
    borrowerName,
    borrowerContact,
    amount,
    currency,
    lendingDate,
    expectedRepaymentDate,
    status,
    notes,
  },
  client
) {
  const { rows } = await client.query(
    `INSERT INTO lending_records (
       user_id, account_id, borrower_name, borrower_contact,
       original_amount, remaining_amount, currency, lending_date,
       expected_repayment_date, status, notes
     )
     VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $8, $9, $10)
     RETURNING id, account_id, borrower_name, borrower_contact,
               original_amount, remaining_amount, currency, lending_date,
               expected_repayment_date, status, notes, created_at, updated_at`,
    [
      userId,
      accountId,
      borrowerName,
      borrowerContact || null,
      amount,
      currency,
      lendingDate,
      expectedRepaymentDate || null,
      status,
      notes || '',
    ]
  );
  return computeEffectiveStatus(rows[0]);
}

async function findRepaymentByIdempotencyKey(userId, idempotencyKey, client) {
  if (!idempotencyKey) return null;
  const { rows } = await client.query(
    `SELECT id FROM lending_repayments WHERE user_id = $1 AND idempotency_key = $2`,
    [userId, idempotencyKey]
  );
  return rows[0] || null;
}

async function createRepayment(
  {
    userId,
    lendingRecordId,
    accountId,
    amount,
    repaymentDate,
    paymentMethod,
    notes,
    idempotencyKey,
  },
  client
) {
  const { rows } = await client.query(
    `INSERT INTO lending_repayments (
       user_id, lending_record_id, account_id, amount, repayment_date, payment_method, notes, idempotency_key
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, lending_record_id, amount, repayment_date, payment_method, notes, created_at`,
    [
      userId,
      lendingRecordId,
      accountId,
      amount,
      repaymentDate,
      paymentMethod,
      notes,
      idempotencyKey || null,
    ]
  );
  return rows[0];
}

async function updateBalanceAndStatus(userId, id, { remainingAmount, status }, client) {
  const { rows } = await client.query(
    `UPDATE lending_records
     SET remaining_amount = $1, status = $2
     WHERE id = $3 AND user_id = $4
     RETURNING id, account_id, borrower_name, borrower_contact,
               original_amount, remaining_amount, currency, lending_date,
               expected_repayment_date, status, notes, created_at, updated_at`,
    [remainingAmount, status, id, userId]
  );
  return rows[0] ? computeEffectiveStatus(rows[0]) : null;
}

module.exports = {
  listByUser,
  findById,
  listRepayments,
  createRecord,
  findRepaymentByIdempotencyKey,
  createRepayment,
  updateBalanceAndStatus,
};
