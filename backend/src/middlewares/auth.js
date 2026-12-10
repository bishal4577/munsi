const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Authentication Middleware (Web Cookie + Mobile Bearer JWT).
 * Enforces explicit HS256 algorithm, issuer, audience, and UUID subject validation.
 */
function authenticate(req, res, next) {
  let token = null;
  let authTransport = null;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
    authTransport = 'bearer';
  } else if (req.cookies && req.cookies.munsi_access_token) {
    token = req.cookies.munsi_access_token;
    authTransport = 'cookie';
  }

  if (!token) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }

  try {
    const payload = jwt.verify(token, env.jwt.accessSecret, {
      algorithms: [env.jwt.algorithm],
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
    });

    if (!payload.sub || !UUID_REGEX.test(payload.sub)) {
      return next(new AppError('Invalid token subject', 401, 'INVALID_TOKEN'));
    }

    req.user = {
      id: payload.sub,
      email: payload.email,
      sessionFamilyId: payload.fid || null,
    };
    req.authTransport = authTransport;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authenticate;
