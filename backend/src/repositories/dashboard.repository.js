const { query } = require('../config/db');

async function getLifetimeAggregates(userId) {
  const { rows } = await query(
    `SELECT
       COALESCE((SELECT SUM(opening_balance) FROM accounts WHERE user_id = $1), 0) AS opening_balance,
       COALESCE((SELECT SUM(amount) FROM transactions WHERE user_id = $1 AND type = 'income'), 0) AS total_income,
       COALESCE((SELECT SUM(amount) FROM transactions WHERE user_id = $1 AND type = 'expense'), 0) AS total_expenses,
       COALESCE((SELECT SUM(amount) FROM transactions WHERE user_id = $1 AND type = 'lending'), 0) AS total_lent,
       COALESCE((SELECT SUM(amount) FROM transactions WHERE user_id = $1 AND type = 'lending_repayment'), 0) AS total_lending_repaid,
       COALESCE((SELECT SUM(amount) FROM transactions WHERE user_id = $1 AND type = 'borrowing'), 0) AS total_borrowed,
       COALESCE((SELECT SUM(amount) FROM transactions WHERE user_id = $1 AND type = 'borrowing_repayment'), 0) AS total_borrowing_repaid`,
    [userId]
  );
  return rows[0];
}

async function getPeriodSpendingSummaries(userId) {
  const { rows } = await query(
    `SELECT
       COALESCE(SUM(CASE WHEN transaction_date = CURRENT_DATE THEN amount ELSE 0 END), 0) AS today_spending,
       COALESCE(SUM(CASE WHEN transaction_date >= DATE_TRUNC('week', CURRENT_DATE)::date THEN amount ELSE 0 END), 0) AS week_spending,
       COALESCE(SUM(CASE WHEN transaction_date >= DATE_TRUNC('month', CURRENT_DATE)::date THEN amount ELSE 0 END), 0) AS month_spending,
       COALESCE(SUM(CASE WHEN transaction_date >= DATE_TRUNC('year', CURRENT_DATE)::date THEN amount ELSE 0 END), 0) AS year_spending
     FROM transactions
     WHERE user_id = $1 AND type = 'expense'`,
    [userId]
  );
  return rows[0];
}

async function getPeriodTotals(userId, startDate, endDate) {
  const conditions = ['user_id = $1'];
  const params = [userId];

  if (startDate) {
    params.push(startDate);
    conditions.push(`transaction_date >= $${params.length}`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`transaction_date <= $${params.length}`);
  }

  const { rows } = await query(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS period_income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS period_expenses
     FROM transactions
     WHERE ${conditions.join(' AND ')}`,
    params
  );
  return rows[0];
}

async function getRecentTransactions(userId, limit = 8) {
  const { rows } = await query(
    `SELECT t.id, t.type, t.amount, t.currency, t.transaction_date, t.payment_method,
            t.source, t.description, c.name AS category_name, c.color AS category_color
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.user_id = $1
     ORDER BY t.transaction_date DESC, t.created_at DESC
     LIMIT $2`,
    [userId, limit]
  );
  return rows;
}

async function getTopExpenseCategories(userId, startDate = null, endDate = null, limit = 5) {
  const conditions = [`t.user_id = $1`, `t.type = 'expense'`];
  const params = [userId];

  if (startDate) {
    params.push(startDate);
    conditions.push(`t.transaction_date >= $${params.length}`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`t.transaction_date <= $${params.length}`);
  }

  params.push(limit);
  const { rows } = await query(
    `SELECT c.id AS category_id, c.name AS category_name, c.color, c.icon,
            COALESCE(SUM(t.amount), 0) AS total_amount,
            COUNT(t.id)::int AS transaction_count
     FROM transactions t
     JOIN categories c ON c.id = t.category_id
     WHERE ${conditions.join(' AND ')}
     GROUP BY c.id, c.name, c.color, c.icon
     ORDER BY total_amount DESC
     LIMIT $${params.length}`,
    params
  );
  return rows;
}

async function getMonthlyIncomeVsExpenses(userId, months = 6) {
  const { rows } = await query(
    `SELECT TO_CHAR(DATE_TRUNC('month', transaction_date), 'YYYY-MM') AS month,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses
     FROM transactions
     WHERE user_id = $1
       AND type IN ('income', 'expense')
       AND transaction_date >= (DATE_TRUNC('month', CURRENT_DATE) - ($2::int - 1) * INTERVAL '1 month')::date
     GROUP BY DATE_TRUNC('month', transaction_date)
     ORDER BY month ASC`,
    [userId, months]
  );
  return rows;
}

async function getRepaymentHighlights(userId) {
  const { rows: pendingLending } = await query(
    `SELECT id, borrower_name AS party_name, remaining_amount, currency, expected_repayment_date,
            CASE
              WHEN expected_repayment_date < CURRENT_DATE THEN 'overdue'
              ELSE status
            END AS status,
            'lending' AS kind
     FROM lending_records
     WHERE user_id = $1 AND remaining_amount > 0
     ORDER BY expected_repayment_date ASC NULLS LAST
     LIMIT 10`,
    [userId]
  );

  const { rows: pendingBorrowing } = await query(
    `SELECT id, lender_name AS party_name, remaining_amount, currency, expected_repayment_date,
            CASE
              WHEN expected_repayment_date < CURRENT_DATE THEN 'overdue'
              ELSE status
            END AS status,
            'borrowing' AS kind
     FROM borrowing_records
     WHERE user_id = $1 AND remaining_amount > 0
     ORDER BY expected_repayment_date ASC NULLS LAST
     LIMIT 10`,
    [userId]
  );

  const allPending = [...pendingLending, ...pendingBorrowing];
  const overdue = allPending.filter((item) => item.status === 'overdue');
  const upcoming = allPending.filter(
    (item) => item.status !== 'overdue' && item.expected_repayment_date !== null
  );

  return { pending: allPending, overdue, upcoming };
}

module.exports = {
  getLifetimeAggregates,
  getPeriodSpendingSummaries,
  getPeriodTotals,
  getRecentTransactions,
  getTopExpenseCategories,
  getMonthlyIncomeVsExpenses,
  getRepaymentHighlights,
};
