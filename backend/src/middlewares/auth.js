const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Authentication Middleware (Web Cookie + Mobile Bearer JWT).
 *
 * Developer Note (Intermediate):
 * - Web clients authenticate via an `HttpOnly` cookie (`munsi_access_token`)
 *   which JavaScript cannot read (protecting against XSS token theft).
 * - Mobile clients (React Native / Expo) authenticate via the standard
 *   `Authorization: Bearer <token>` header, stored in `expo-secure-store`.
 * - Attach this middleware to every protected route BEFORE the controller.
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
    const payload = jwt.verify(token, env.jwt.accessSecret);
    req.user = {
      id: payload.sub,
      email: payload.email,
    };
    req.authTransport = authTransport;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = authenticate;
