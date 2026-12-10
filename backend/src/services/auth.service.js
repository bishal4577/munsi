const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { generateRandomToken, hashToken } = require('../utils/crypto');
const {
  generateTotpSecret,
  buildOtpAuthUri,
  verifyTotpCode,
  generateRecoveryCodes,
} = require('../utils/totp');
const authRepository = require('../repositories/auth.repository');
const emailService = require('./email.service');
const auditService = require('../security/audit/audit.service');
const detectionService = require('../security/detection/detection.service');

const BCRYPT_ROUNDS = 12;
const REFRESH_TOKEN_TTL_DAYS = 7;

function signAccessToken(user, familyId = null) {
  return jwt.sign(
    { email: user.email, ...(familyId ? { fid: familyId } : {}) },
    env.jwt.accessSecret,
    {
      subject: user.id,
      expiresIn: env.jwt.accessExpiresIn,
      algorithm: env.jwt.algorithm,
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
    }
  );
}

async function issueSessionTokens(user, { familyId = null, context = {} } = {}) {
  const effectiveFamilyId = familyId || crypto.randomUUID();
  const accessToken = signAccessToken(user, effectiveFamilyId);
  const rawRefreshToken = generateRandomToken(40);
  const tokenHash = hashToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await authRepository.saveRefreshToken({
    userId: user.id,
    tokenHash,
    expiresAt,
    familyId: effectiveFamilyId,
    ipAddress: context.ipAddress || null,
    userAgent: context.userAgent || null,
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    csrfToken: generateRandomToken(24),
  };
}

async function verifyMfaChallenge(user, code, context = {}) {
  if (!code) {
    throw new AppError('MFA verification code is required', 403, 'MFA_REQUIRED');
  }

  const totpValid = user.mfa_secret && verifyTotpCode(user.mfa_secret, code);
  if (totpValid) {
    return true;
  }

  const normalizedRecovery = String(code).trim().toUpperCase();
  const recoveryValid = await authRepository.consumeRecoveryCode(
    user.id,
    hashToken(normalizedRecovery)
  );
  if (recoveryValid) {
    await auditService.logSecurityEvent({
      eventType: 'MFA_RECOVERY_CODE_USED',
      severity: 'medium',
      userId: user.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      resourceType: 'mfa',
      outcome: 'success',
    });
    return true;
  }

  await detectionService.processSecuritySignal({
    ruleKey: 'MFA_VERIFICATION_FAIL',
    actorKey: user.id,
    userId: user.id,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'mfa',
  });
  throw new AppError('Invalid MFA verification code', 401, 'INVALID_MFA_CODE');
}

async function register({ fullName, email, password, currency }, context = {}) {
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

  const tokens = await issueSessionTokens(user, { context });
  const fullProfile = await authRepository.findUserById(user.id);

  await auditService.logSecurityEvent({
    eventType: 'AUTH_REGISTER',
    severity: 'informational',
    userId: user.id,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'user',
    outcome: 'success',
  });

  return {
    user: fullProfile,
    ...tokens,
  };
}

async function login({ email, password, mfaCode }, context = {}) {
  const user = await authRepository.findUserByEmail(email);
  if (!user) {
    await detectionService.processSecuritySignal({
      ruleKey: 'AUTH_BRUTE_FORCE',
      actorKey: context.ipAddress || email,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      resourceType: 'auth',
    });
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.is_active) {
    throw new AppError('Account is disabled', 403, 'ACCOUNT_DISABLED');
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatches) {
    await detectionService.processSecuritySignal({
      ruleKey: 'AUTH_BRUTE_FORCE',
      actorKey: user.id,
      userId: user.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      resourceType: 'auth',
    });
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (user.mfa_enabled) {
    await verifyMfaChallenge(user, mfaCode, context);
  }

  await authRepository.updateLastLogin(user.id);
  const tokens = await issueSessionTokens(user, { context });
  const fullProfile = await authRepository.findUserById(user.id);

  await auditService.logSecurityEvent({
    eventType: 'AUTH_LOGIN',
    severity: 'informational',
    userId: user.id,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'session',
    outcome: 'success',
  });

  return {
    user: fullProfile,
    ...tokens,
  };
}

async function refreshSession(rawRefreshToken, context = {}) {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token is required', 401, 'REFRESH_TOKEN_MISSING');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await authRepository.findValidRefreshToken(tokenHash);

  if (!stored) {
    throw new AppError('Refresh token is invalid or expired', 401, 'INVALID_REFRESH_TOKEN');
  }

  // Refresh-token reuse detection: an already-revoked token was replayed
  if (stored.revoked_at) {
    if (stored.family_id && authRepository.revokeRefreshTokenFamily) {
      await authRepository.revokeRefreshTokenFamily(stored.family_id);
    } else {
      await authRepository.revokeAllUserRefreshTokens(stored.user_id);
    }

    await detectionService.processSecuritySignal({
      ruleKey: 'REFRESH_TOKEN_REUSE',
      actorKey: stored.user_id,
      userId: stored.user_id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      resourceType: 'session',
    });

    throw new AppError(
      'Refresh token reuse detected. Session family revoked; please sign in again.',
      401,
      'REFRESH_TOKEN_REUSED'
    );
  }

  if (new Date(stored.expires_at) <= new Date()) {
    throw new AppError('Refresh token is invalid or expired', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = await authRepository.findUserById(stored.user_id);
  if (!user || !user.is_active) {
    throw new AppError('User account unavailable', 401, 'UNAUTHORIZED');
  }

  await authRepository.revokeRefreshToken(tokenHash);
  const tokens = await issueSessionTokens(user, {
    familyId: stored.family_id || null,
    context,
  });

  return {
    user,
    ...tokens,
  };
}

async function logout(rawRefreshToken, context = {}) {
  if (rawRefreshToken) {
    await authRepository.revokeRefreshToken(hashToken(rawRefreshToken));
  }
  if (context.userId) {
    await auditService.logSecurityEvent({
      eventType: 'AUTH_LOGOUT',
      severity: 'informational',
      userId: context.userId,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
      resourceType: 'session',
      outcome: 'success',
    });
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

async function forgotPassword(email, context = {}) {
  const user = await authRepository.findUserByEmail(email);
  if (!user) {
    return;
  }

  const rawResetToken = generateRandomToken(32);
  await authRepository.createAuthActionToken({
    userId: user.id,
    purpose: 'password_reset',
    tokenHash: hashToken(rawResetToken),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });

  await emailService.sendPasswordResetEmail({
    to: user.email,
    fullName: user.full_name,
    token: rawResetToken,
  });

  await auditService.logSecurityEvent({
    eventType: 'AUTH_PASSWORD_RESET_REQUEST',
    severity: 'low',
    userId: user.id,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'user',
    outcome: 'success',
  });
}

async function resetPassword({ token, newPassword }, context = {}) {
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

  await auditService.logSecurityEvent({
    eventType: 'AUTH_PASSWORD_RESET_COMPLETE',
    severity: 'medium',
    userId: tokenRecord.user_id,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'user',
    outcome: 'success',
  });
}

async function changePassword(userId, { currentPassword, newPassword }, context = {}) {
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

  await auditService.logSecurityEvent({
    eventType: 'AUTH_PASSWORD_CHANGED',
    severity: 'medium',
    userId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'user',
    outcome: 'success',
  });
}

async function setupMfa(userId) {
  const user = await authRepository.findUserWithPasswordById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  if (user.mfa_enabled) {
    throw new AppError('MFA is already enabled on this account', 409, 'MFA_ALREADY_ENABLED');
  }

  const secret = generateTotpSecret();
  await authRepository.setPendingMfaSecret(userId, secret);
  return {
    secret,
    otpauthUri: buildOtpAuthUri({ secret, email: user.email }),
  };
}

async function enableMfa(userId, code, context = {}) {
  const user = await authRepository.findUserWithPasswordById(userId);
  if (!user || !user.mfa_secret) {
    throw new AppError('MFA setup must be initiated first', 400, 'MFA_NOT_INITIALIZED');
  }

  if (!verifyTotpCode(user.mfa_secret, code)) {
    throw new AppError('Invalid TOTP verification code', 400, 'INVALID_MFA_CODE');
  }

  const recoveryCodes = generateRecoveryCodes(8);
  const codeHashes = recoveryCodes.map((c) => hashToken(c));
  await authRepository.enableMfaWithRecoveryCodes(userId, codeHashes);

  await auditService.logSecurityEvent({
    eventType: 'MFA_ENABLED',
    severity: 'medium',
    userId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'mfa',
    outcome: 'success',
  });

  return { recoveryCodes };
}

async function disableMfa(userId, { currentPassword, code }, context = {}) {
  const user = await authRepository.findUserWithPasswordById(userId);
  if (!user || !user.mfa_enabled) {
    throw new AppError('MFA is not enabled on this account', 400, 'MFA_NOT_ENABLED');
  }

  const pwMatches = await bcrypt.compare(currentPassword, user.password_hash);
  if (!pwMatches) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
  }

  await verifyMfaChallenge(user, code, context);
  await authRepository.disableMfa(userId);

  await auditService.logSecurityEvent({
    eventType: 'MFA_DISABLED',
    severity: 'high',
    userId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'mfa',
    outcome: 'success',
  });
}

async function listSessions(userId, currentFamilyId = null) {
  const sessions = await authRepository.listActiveSessions(userId);
  return sessions.map((s) => ({
    ...s,
    isCurrent: Boolean(currentFamilyId && s.family_id === currentFamilyId),
  }));
}

async function revokeSession(userId, sessionId, context = {}) {
  const revoked = await authRepository.revokeSessionById(userId, sessionId);
  if (!revoked) {
    throw new AppError('Active session not found', 404, 'SESSION_NOT_FOUND');
  }
  await auditService.logSecurityEvent({
    eventType: 'SESSION_REVOKED',
    severity: 'medium',
    userId,
    sessionId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'session',
    outcome: 'success',
  });
}

async function revokeAllSessions(userId, context = {}) {
  await authRepository.revokeAllUserRefreshTokens(userId);
  await auditService.logSecurityEvent({
    eventType: 'ALL_SESSIONS_REVOKED',
    severity: 'high',
    userId,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    resourceType: 'session',
    outcome: 'success',
  });
}

module.exports = {
  signAccessToken,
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
  setupMfa,
  enableMfa,
  disableMfa,
  listSessions,
  revokeSession,
  revokeAllSessions,
};
