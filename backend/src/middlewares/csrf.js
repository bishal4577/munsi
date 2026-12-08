const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Double-Submit Cookie CSRF Protection Middleware.
 *
 * Developer Note (Intermediate):
 * - Browsers automatically attach `HttpOnly` cookies on cross-site requests,
 *   which exposes cookie-authenticated endpoints to CSRF attacks.
 * - On login/register/refresh, the backend sets a readable `munsi_csrf_token`
 *   cookie. The Web client must echo that value in the `X-CSRF-Token` header
 *   for all state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
 * - Mobile clients using `Authorization: Bearer ...` are NOT vulnerable to
 *   cookie-based CSRF and bypass this check when no auth cookie is used.
 */
function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  // Mobile or API clients using Bearer headers without auth cookies are not subject to cookie CSRF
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
