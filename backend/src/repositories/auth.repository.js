const { query, withTransaction } = require('../config/db');
const {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} = require('../constants/defaultCategories');

async function findUserByEmail(email) {
  const { rows } = await query(
    `SELECT id, full_name, email, password_hash, is_email_verified, is_active,
            mfa_enabled, mfa_secret, last_login_at, created_at
     FROM users
     WHERE email = $1`,
    [email]
  );
  return rows[0] || null;
}

async function findUserById(userId) {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.is_email_verified, u.is_active,
            u.mfa_enabled, u.mfa_verified_at, u.last_login_at, u.created_at,
            s.theme, s.currency, s.date_format, s.email_notifications, s.repayment_reminders
     FROM users u
     LEFT JOIN user_settings s ON s.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function findUserWithPasswordById(userId) {
  const { rows } = await query(
    `SELECT id, email, password_hash, mfa_enabled, mfa_secret FROM users WHERE id = $1`,
    [userId]
  );
  return rows[0] || null;
}

async function createUserWithDefaults({ fullName, email, passwordHash, currency }) {
  return withTransaction(async (client) => {
    const { rows: userRows } = await client.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email, is_email_verified, mfa_enabled, created_at`,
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

async function setPendingMfaSecret(userId, secret) {
  await query(`UPDATE users SET mfa_secret = $1 WHERE id = $2`, [secret, userId]);
}

async function enableMfaWithRecoveryCodes(userId, codeHashes) {
  return withTransaction(async (client) => {
    await client.query(
      `UPDATE users SET mfa_enabled = TRUE, mfa_verified_at = NOW() WHERE id = $1`,
      [userId]
    );
    await client.query(`DELETE FROM mfa_recovery_codes WHERE user_id = $1`, [userId]);
    for (const hash of codeHashes) {
      await client.query(
        `INSERT INTO mfa_recovery_codes (user_id, code_hash) VALUES ($1, $2)`,
        [userId, hash]
      );
    }
  });
}

async function disableMfa(userId) {
  return withTransaction(async (client) => {
    await client.query(
      `UPDATE users SET mfa_enabled = FALSE, mfa_secret = NULL, mfa_verified_at = NULL WHERE id = $1`,
      [userId]
    );
    await client.query(`DELETE FROM mfa_recovery_codes WHERE user_id = $1`, [userId]);
  });
}

async function consumeRecoveryCode(userId, codeHash) {
  const { rows } = await query(
    `UPDATE mfa_recovery_codes
     SET used_at = NOW()
     WHERE user_id = $1 AND code_hash = $2 AND used_at IS NULL
     RETURNING id`,
    [userId, codeHash]
  );
  return Boolean(rows[0]);
}

async function saveRefreshToken({
  userId,
  tokenHash,
  expiresAt,
  familyId,
  ipAddress = null,
  userAgent = null,
}) {
  const { rows } = await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, family_id, ip_address, user_agent)
     VALUES ($1, $2, $3, COALESCE($4, gen_random_uuid()), $5, $6)
     RETURNING id, family_id`,
    [userId, tokenHash, expiresAt, familyId || null, ipAddress, userAgent]
  );
  return rows[0];
}

async function findValidRefreshToken(tokenHash) {
  const { rows } = await query(
    `SELECT id, user_id, family_id, expires_at, revoked_at
     FROM refresh_tokens
     WHERE token_hash = $1`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function revokeRefreshToken(tokenHash) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW(), last_used_at = NOW()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash]
  );
}

async function revokeRefreshTokenFamily(familyId) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE family_id = $1 AND revoked_at IS NULL`,
    [familyId]
  );
}

async function revokeAllUserRefreshTokens(userId) {
  await query(
    `UPDATE refresh_tokens SET revoked_at = NOW()
     WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

async function listActiveSessions(userId) {
  const { rows } = await query(
    `SELECT id, family_id, ip_address, user_agent, created_at, last_used_at, expires_at
     FROM refresh_tokens
     WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
     ORDER BY last_used_at DESC`,
    [userId]
  );
  return rows;
}

async function revokeSessionById(userId, sessionId) {
  const { rowCount } = await query(
    `UPDATE refresh_tokens
     SET revoked_at = NOW()
     WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
    [sessionId, userId]
  );
  return rowCount > 0;
}

async function setUserActiveStatus(userId, isActive) {
  const { rows } = await query(
    `UPDATE users SET is_active = $1 WHERE id = $2
     RETURNING id, email, is_active`,
    [isActive, userId]
  );
  return rows[0] || null;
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
  setPendingMfaSecret,
  enableMfaWithRecoveryCodes,
  disableMfa,
  consumeRecoveryCode,
  saveRefreshToken,
  findValidRefreshToken,
  revokeRefreshToken,
  revokeRefreshTokenFamily,
  revokeAllUserRefreshTokens,
  listActiveSessions,
  revokeSessionById,
  setUserActiveStatus,
  createAuthActionToken,
  findValidAuthActionToken,
  markAuthActionTokenUsed,
};
