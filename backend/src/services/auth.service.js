const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { generateRandomToken, hashToken } = require('../utils/crypto');
const authRepository = require('../repositories/auth.repository');
const emailService = require('./email.service');

const BCRYPT_ROUNDS = 12;
const REFRESH_TOKEN_TTL_DAYS = 7;

function signAccessToken(user) {
  return jwt.sign({ email: user.email }, env.jwt.accessSecret, {
    subject: user.id,
    expiresIn: env.jwt.accessExpiresIn,
  });
}

async function issueSessionTokens(user) {
  const accessToken = signAccessToken(user);
  const rawRefreshToken = generateRandomToken(40);
  const tokenHash = hashToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await authRepository.saveRefreshToken({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    csrfToken: generateRandomToken(24),
  };
}

async function register({ fullName, email, password, currency }) {
  const existing = await authRepository.findUserByEmail(email);
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await authRepository.createUserWithDefaults({
    fullName,
    email,
    passwordHash,
    currency,
  });

  // Create email verification token (24h TTL)
  const rawVerificationToken = generateRandomToken(32);
  await authRepository.createAuthActionToken({
    userId: user.id,
    purpose: 'email_verification',
    tokenHash: hashToken(rawVerificationToken),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  await emailService.sendVerificationEmail({
    to: user.email,
    fullName: user.full_name,
    token: rawVerificationToken,
  });

  const tokens = await issueSessionTokens(user);
  const fullProfile = await authRepository.findUserById(user.id);

  return {
    user: fullProfile,
    ...tokens,
  };
}

async function login({ email, password }) {
  const user = await authRepository.findUserByEmail(email);
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError('Account is disabled', 403, 'ACCOUNT_DISABLED');
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  await authRepository.updateLastLogin(user.id);
  const tokens = await issueSessionTokens(user);
  const fullProfile = await authRepository.findUserById(user.id);

  return {
    user: fullProfile,
    ...tokens,
  };
}

async function refreshSession(rawRefreshToken) {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is required', 401, 'REFRESH_TOKEN_MISSING');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await authRepository.findValidRefreshToken(tokenHash);

  if (!stored || stored.revoked_at || new Date(stored.expires_at) <= new Date()) {
    throw new AppError('Refresh token is invalid or expired', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = await authRepository.findUserById(stored.user_id);
  if (!user || !user.is_active) {
    throw new AppError('User account unavailable', 401, 'UNAUTHORIZED');
  }

  // Rotate refresh token: revoke old token and issue a fresh pair
  await authRepository.revokeRefreshToken(tokenHash);
  const tokens = await issueSessionTokens(user);

  return {
    user,
    ...tokens,
  };
}

async function logout(rawRefreshToken) {
  if (rawRefreshToken) {
    await authRepository.revokeRefreshToken(hashToken(rawRefreshToken));
  }
}

async function getCurrentUser(userId) {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return user;
}

async function updateProfile(userId, { fullName }) {
  const updated = await authRepository.updateUserProfile(userId, fullName);
  if (!updated) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  return authRepository.findUserById(userId);
}

async function verifyEmail(rawToken) {
  const tokenRecord = await authRepository.findValidAuthActionToken(
    hashToken(rawToken),
    'email_verification'
  );

  if (!tokenRecord || tokenRecord.used_at || new Date(tokenRecord.expires_at) <= new Date()) {
    throw new AppError('Verification token is invalid or expired', 400, 'INVALID_ACTION_TOKEN');
  }

  await authRepository.markEmailVerified(tokenRecord.user_id);
  await authRepository.markAuthActionTokenUsed(tokenRecord.id);
}

async function forgotPassword(email) {
  const user = await authRepository.findUserByEmail(email);
  // Always succeed without revealing whether the email exists (prevents user enumeration)
  if (!user) {
    return;
  }

  const rawResetToken = generateRandomToken(32);
  await authRepository.createAuthActionToken({
    userId: user.id,
    purpose: 'password_reset',
    tokenHash: hashToken(rawResetToken),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
  });

  await emailService.sendPasswordResetEmail({
    to: user.email,
    fullName: user.full_name,
    token: rawResetToken,
  });
}

async function resetPassword({ token, newPassword }) {
  const tokenRecord = await authRepository.findValidAuthActionToken(
    hashToken(token),
    'password_reset'
  );

  if (!tokenRecord || tokenRecord.used_at || new Date(tokenRecord.expires_at) <= new Date()) {
    throw new AppError('Password reset token is invalid or expired', 400, 'INVALID_ACTION_TOKEN');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await authRepository.updatePasswordHash(tokenRecord.user_id, passwordHash);
  await authRepository.markAuthActionTokenUsed(tokenRecord.id);
  await authRepository.revokeAllUserRefreshTokens(tokenRecord.user_id);
}

async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await authRepository.findUserWithPasswordById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const matches = await bcrypt.compare(currentPassword, user.password_hash);
  if (!matches) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await authRepository.updatePasswordHash(userId, passwordHash);
  await authRepository.revokeAllUserRefreshTokens(userId);
}

module.exports = {
  register,
  login,
  refreshSession,
  logout,
  getCurrentUser,
  updateProfile,
  verifyEmail,
  forgotPassword,
  resetPassword,
  changePassword,
};
