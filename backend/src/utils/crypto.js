const crypto = require('crypto');

/**
 * Generate a cryptographically random opaque token (hex string).
 * Used for refresh tokens, CSRF tokens, email verification, and password resets.
 */
function generateRandomToken(byteLength = 32) {
  return crypto.randomBytes(byteLength).toString('hex');
}

/**
 * Hash a token using SHA-256 before storing it in PostgreSQL.
 * Never store raw refresh/reset tokens in the database so a DB leak
 * cannot be replayed directly.
 */
function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

module.exports = {
  generateRandomToken,
  hashToken,
};
