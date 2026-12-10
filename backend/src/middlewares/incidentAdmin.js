const crypto = require('crypto');
const AppError = require('../utils/AppError');

/**
 * Protects incident-response administrative endpoints using an independent
 * `INCIDENT_ADMIN_KEY` secret compared in constant time.
 */
function requireIncidentAdmin(req, res, next) {
  const configuredKey = process.env.INCIDENT_ADMIN_KEY;
  if (!configuredKey || configuredKey.length < 32) {
    return next(
      new AppError(
        'Incident administration is not configured on this environment',
        503,
        'INCIDENT_ADMIN_UNCONFIGURED'
      )
    );
  }

  const providedKey = req.get('x-admin-api-key');
  if (!providedKey) {
    return next(new AppError('Missing incident admin credentials', 401, 'UNAUTHORIZED'));
  }

  const expectedBuf = Buffer.from(configuredKey, 'utf8');
  const providedBuf = Buffer.from(String(providedKey), 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return next(new AppError('Invalid incident admin credentials', 401, 'UNAUTHORIZED'));
  }

  return next();
}

module.exports = requireIncidentAdmin;
