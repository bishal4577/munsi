const auditRepository = require('./audit.repository');
const env = require('../../config/env');

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'password_hash',
  'token',
  'accessToken',
  'refreshToken',
  'cookie',
  'csrfToken',
  'mfaSecret',
  'mfa_secret',
  'recoveryCodes',
]);

function sanitizeMetadata(obj) {
  if (!obj || typeof obj !== 'object') return {};
  const clean = {};
  for (const [key, val] of Object.entries(obj)) {
    if (REDACTED_KEYS.has(key)) continue;
    clean[key] = typeof val === 'object' && val !== null ? sanitizeMetadata(val) : val;
  }
  return clean;
}

async function logSecurityEvent({
  eventType,
  severity = 'informational',
  userId = null,
  sessionId = null,
  ipAddress = null,
  userAgent = null,
  resourceType = null,
  ruleId = null,
  outcome = 'success',
  correlationId = null,
  metadata = {},
}) {
  const safeMeta = sanitizeMetadata(metadata);

  if (env.isDeployed) {
    console.info(
      JSON.stringify({
        type: 'SECURITY_EVENT',
        eventType,
        severity,
        userId,
        resourceType,
        ruleId,
        outcome,
        correlationId,
        timestamp: new Date().toISOString(),
      })
    );
  }

  try {
    return await auditRepository.insertAuditLog({
      eventType,
      severity,
      userId,
      sessionId,
      ipAddress,
      userAgent: userAgent ? String(userAgent).slice(0, 250) : null,
      resourceType,
      ruleId,
      outcome,
      correlationId,
      metadata: safeMeta,
    });
  } catch (err) {
    // Never crash business requests if audit persistence fails transiently
    if (!env.isTest) {
      console.error('[SecurityAudit] Failed to persist audit event:', err.message);
    }
    return null;
  }
}

async function getUserSecurityEvents(userId, filters) {
  return auditRepository.listUserAuditLogs(userId, filters);
}

module.exports = {
  sanitizeMetadata,
  logSecurityEvent,
  getUserSecurityEvents,
};
