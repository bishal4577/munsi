const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../../config/db');
const env = require('../../config/env');
const {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} = require('../../constants/defaultCategories');

/**
 * Development-only database seed script.
 * Never run this in production (enforced by environment check).
 */
async function seedDevelopmentData() {
  if (env.isProduction) {
    throw new Error('Refusing to run development seed in production environment.');
  }

  const demoEmail = 'demo@munsi.local';
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [demoEmail]);
  if (existing.rows.length > 0) {
    console.info('Development seed user already exists.');
    return;
  }

  const passwordHash = await bcrypt.hash('DemoPass123!', 12);

  await withTransaction(async (client) => {
    const { rows: userRows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash, is_email_verified)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id`,
      ['Munsi Demo User', demoEmail, passwordHash]
    );
    const userId = userRows[0].id;

    await client.query(
      `INSERT INTO user_settings (user_id, theme, currency, date_format)
       VALUES ($1, 'system', 'USD', 'YYYY-MM-DD')`,
      [userId]
    );

    await client.query(
      `INSERT INTO accounts (user_id, name, currency, opening_balance, is_default)
       VALUES ($1, 'Primary Account', 'USD', 1000.00, TRUE)`,
      [userId]
    );

    for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (user_id, name, type, icon, color, is_default)
         VALUES ($1, $2, 'expense', $3, $4, TRUE)`,
        [userId, cat.name, cat.icon, cat.color]
      );
    }

    for (const cat of DEFAULT_INCOME_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (user_id, name, type, icon, color, is_default)
         VALUES ($1, $2, 'income', $3, $4, TRUE)`,
        [userId, cat.name, cat.icon, cat.color]
      );
    }
  });

  console.info('Development seed completed for demo@munsi.local (password: DemoPass123!).');
}

if (require.main === module) {
  seedDevelopmentData()
    .then(async () => {
      await pool.end();
    })
    .catch(async (error) => {
      console.error('Seed failed:', error);
      await pool.end();
      process.exit(1);
    });
}

module.exports = { seedDevelopmentData };
