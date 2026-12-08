const { query, withTransaction } = require('../config/db');
const {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} = require('../constants/defaultCategories');

/**
 * Auth Repository — All SQL queries for users, onboarding defaults, and tokens.
 *
 * Developer Note (Intermediate):
 * Keep all SQL inside repositories so services remain focused on business logic
 * and can be unit-tested cleanly.
 */
async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, full_name, email, password_hash, is_email_verified, is_active, last_login_at, created_at
     FROM users
     WHERE email = $1`,
    [email]
  );
  return rows[0] || null;
}

async function findUserById(userId) {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.is_email_verified, u.is_active, u.last_login_at, u.created_at,
            s.theme, s.currency, s.date_format, s.email_notifications, s.repayment_reminders
     FROM users u
     LEFT JOIN user_settings s ON s.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function findUserWithPasswordById(userId) {
  const { rows } = await query(`SELECT id, email, password_hash FROM users WHERE id = $1`, [
    userId,
  ]);
  return rows[0] || null;
}

/**
 * Create a new user and provision their default settings, primary account,
 * and default income/expense categories atomically inside a single transaction.
 */
async function createUserWithDefaults({ fullName, email, passwordHash, currency }) {
  return withTransaction(async (client) => {
    const { rows: userRows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email, is_email_verified, created_at`,
      [fullName, email, passwordHash]
    );
    const user = userRows[0];

    await client.query(
      `INSERT INTO user_settings (user_id, theme, currency, date_format)
       VALUES ($1, 'system', $2, 'YYYY-MM-DD')`,
      [user.id, currency]
    );

    await client.query(
      `INSERT INTO accounts (user_id, name, currency, opening_balance, is_default)
       VALUES ($1, 'Primary Account', $2, 0.00, TRUE)`,
      [user.id, currency]
    );

    for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (user_id, name, type, icon, color, is_default)
         VALUES ($1, $2, 'expense', $3, $4, TRUE)`,
        [user.id, cat.name, cat.icon, cat.color]
      );
    }

    for (const cat of DEFAULT_INCOME_CATEGORIES) {
      await client.query(
        `INSERT INTO categories (user_id, name, type, icon, color, is_default)
         VALUES ($1, $2, 'income', $3, $4, TRUE)`,
        [user.id, cat.name, cat.icon, cat.color]
      );
    }

    return user;
  });
}

async function updateLastLogin(userId) {
  await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [userId]);
}

async function updateUserProfile(userId, fullName) {
  const { rows } = await query(
    `UPDATE users SET full_name = $1 WHERE id = $2
     RETURNING id, full_name, email, is_email_verified, created_at`,
    [fullName, userId]
  );
  return rows[0] || null;
}

async function updatePasswordHash(userId, passwordHash) {
  await query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [passwordHash, userId]);
}

async function markEmailVerified(userId) {
  await query(`UPDATE users SET is_email_verified = TRUE WHERE id = $1`, [userId]);
}

async function saveRefreshToken({ userId, tokenHash, expiresAt }) {
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [userId, tokenHash, expiresAt]
  );
}

async function findValidRefreshToken(tokenHash) {
  const { rows } = await query(
    `SELECT id, user_id, expires_at, revoked_at
     FROM refresh_tokens
     WHERE token_hash = $1`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function revokeRefreshToken(tokenHash) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash]
  );
}

async function revokeAllUserRefreshTokens(userId) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

async function createAuthActionToken({ userId, purpose, tokenHash, expiresAt }) {
  await query(
    `INSERT INTO auth_action_tokens (user_id, purpose, token_hash, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [userId, purpose, tokenHash, expiresAt]
  );
}

async function findValidAuthActionToken(tokenHash, purpose) {
  const { rows } = await query(
    `SELECT id, user_id, expires_at, used_at
     FROM auth_action_tokens
     WHERE token_hash = $1 AND purpose = $2`,
    [tokenHash, purpose]
  );
  return rows[0] || null;
}

async function markAuthActionTokenUsed(id) {
  await query(`UPDATE auth_action_tokens SET used_at = NOW() WHERE id = $1`, [id]);
}

module.exports = {
  findUserByEmail,
  findUserById,
  findUserWithPasswordById,
  createUserWithDefaults,
  updateLastLogin,
  updateUserProfile,
  updatePasswordHash,
  markEmailVerified,
  saveRefreshToken,
  findValidRefreshToken,
  revokeRefreshToken,
  revokeAllUserRefreshTokens,
  createAuthActionToken,
  findValidAuthActionToken,
  markAuthActionTokenUsed,
};
