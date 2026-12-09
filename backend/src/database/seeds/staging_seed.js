const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../../config/db');
const env = require('../../config/env');
const {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} = require('../../constants/defaultCategories');

/**
 * Synthetic Staging Seed Script.
 * Creates clearly identifiable fictional test accounts and financial records.
 * Explicitly refuses to run in production.
 */
async function seedStagingData() {
  if (env.isProduction) {
    throw new Error('Refusing to run staging seed in production environment.');
  }

  const testEmail = 'staging.tester@munsi.example';
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [testEmail]);
  if (existing.rows.length > 0) {
    console.info('Staging synthetic user already exists.');
    return;
  }

  const passwordHash = await bcrypt.hash('StagingTest#2026!', 12);

  await withTransaction(async (client) => {
    const { rows: userRows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash, is_email_verified)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id`,
      ['Staging QA User', testEmail, passwordHash]
    );
    const userId = userRows[0].id;

    await client.query(
      `INSERT INTO user_settings (user_id, theme, currency, date_format, email_notifications, repayment_reminders)
       VALUES ($1, 'system', 'USD', 'YYYY-MM-DD', FALSE, FALSE)`,
      [userId]
    );

    const { rows: accRows } = await client.query(
      `INSERT INTO accounts (user_id, name, currency, opening_balance, is_default)
       VALUES ($1, 'Primary Account', 'USD', 1000.00, TRUE)
       RETURNING id`,
      [userId]
    );
    const accountId = accRows[0].id;

    let expenseCatId = null;
    let incomeCatId = null;

    for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
      const { rows } = await client.query(
        `INSERT INTO categories (user_id, name, type, icon, color, is_default)
         VALUES ($1, $2, 'expense', $3, $4, TRUE)
         RETURNING id`,
        [userId, cat.name, cat.icon, cat.color]
      );
      if (!expenseCatId) expenseCatId = rows[0].id;
    }

    for (const cat of DEFAULT_INCOME_CATEGORIES) {
      const { rows } = await client.query(
        `INSERT INTO categories (user_id, name, type, icon, color, is_default)
         VALUES ($1, $2, 'income', $3, $4, TRUE)
         RETURNING id`,
        [userId, cat.name, cat.icon, cat.color]
      );
      if (!incomeCatId) incomeCatId = rows[0].id;
    }

    const today = new Date().toISOString().slice(0, 10);

    // Fictional income & expense
    await client.query(
      `INSERT INTO transactions (user_id, account_id, category_id, type, amount, currency, transaction_date, payment_method, source, description)
       VALUES ($1, $2, $3, 'income', 3500.00, 'USD', $4, 'bank_transfer', 'Fictional Employer', 'Synthetic staging salary')`,
      [userId, accountId, incomeCatId, today]
    );

    await client.query(
      `INSERT INTO transactions (user_id, account_id, category_id, type, amount, currency, transaction_date, payment_method, description)
       VALUES ($1, $2, $3, 'expense', 120.50, 'USD', $4, 'card', 'Synthetic staging groceries')`,
      [userId, accountId, expenseCatId, today]
    );

    // Fictional lending + partial repayment
    const { rows: lendRows } = await client.query(
      `INSERT INTO lending_records (user_id, account_id, borrower_name, original_amount, remaining_amount, currency, lending_date, status, notes)
       VALUES ($1, $2, 'Test Borrower A', 500.00, 300.00, 'USD', $3, 'partially_paid', 'Synthetic staging loan')
       RETURNING id`,
      [userId, accountId, today]
    );
    await client.query(
      `INSERT INTO transactions (user_id, account_id, type, amount, currency, transaction_date, payment_method, source, description, reference_id)
       VALUES ($1, $2, 'lending', 500.00, 'USD', $3, 'cash', 'Test Borrower A', 'Lent to Test Borrower A', $4)`,
      [userId, accountId, today, lendRows[0].id]
    );
    const { rows: repRows } = await client.query(
      `INSERT INTO lending_repayments (user_id, lending_record_id, account_id, amount, repayment_date, payment_method, notes, idempotency_key)
       VALUES ($1, $2, $3, 200.00, $4, 'cash', 'Synthetic partial repayment', 'staging-seed-rep-1')
       RETURNING id`,
      [userId, lendRows[0].id, accountId, today]
    );
    await client.query(
      `INSERT INTO transactions (user_id, account_id, type, amount, currency, transaction_date, payment_method, source, description, reference_id)
       VALUES ($1, $2, 'lending_repayment', 200.00, 'USD', $3, 'cash', 'Test Borrower A', 'Repayment received from Test Borrower A', $4)`,
      [userId, accountId, today, repRows[0].id]
    );
  });

  console.info('Staging synthetic seed completed (staging.tester@munsi.example).');
}

if (require.main === module) {
  seedStagingData()
    .then(async () => {
      await pool.end();
    })
    .catch(async (error) => {
      console.error('Staging seed failed:', error);
      await pool.end();
      process.exit(1);
    });
}

module.exports = { seedStagingData };
