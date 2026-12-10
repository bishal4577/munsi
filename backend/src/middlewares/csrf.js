const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
]);

/**
 * Double-Submit Cookie CSRF Protection Middleware.
 *
 * Developer Note (Intermediate):
 * - Browsers automatically attach `HttpOnly` cookies on cross-site requests,
 *   which exposes cookie-authenticated endpoints to CSRF attacks.
 * - On login/register/refresh, the backend sets a readable `munsi_csrf_token`
 *   cookie. The Web client must echo that value in the `X-CSRF-Token` header
 *   for all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
 * - Mobile clients (Android/iOS) use `Authorization: Bearer ...` tokens, though
 *   their native HTTP stacks may still attach previously received cookies.
 *   Requests carrying a Bearer token or targeting public login/register routes
 *   bypass cookie CSRF checks.
 */
function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const normalizedPath = req.path.length > 1 ? req.path.replace(/\/+$/, '') : req.path;
  if (CSRF_EXEMPT_PATHS.has(normalizedPath)) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return next();
  }

  const usesAuthCookie = Boolean(
    req.cookies && (req.cookies.munsi_access_token || req.cookies.munsi_refresh_token)
  );
  if (!usesAuthCookie) {
    return next();
  }

  const csrfCookie = req.cookies.munsi_csrf_token;
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    return next(new AppError('Invalid or missing CSRF token', 403, 'CSRF_INVALID'));
  }

  return next();
}

module.exports = verifyCsrf;
