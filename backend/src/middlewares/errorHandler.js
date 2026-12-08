const { ZodError } = require('zod');
const env = require('../config/env');

/**
 * Centralized Express Error Handling Middleware.
 *
 * IMPORTANT (Express Middleware Ordering):
 * This middleware MUST be registered LAST in `app.js` (after all routes and 404
 * handler) and MUST have 4 parameters `(err, req, res, next)` so Express
 * recognizes it as an error-handling middleware.
 */
function errorHandler(err, req, res, _next) {
  // 1. Zod validation errors (if thrown directly instead of via validate middleware)
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      errors: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }

  // 2. PostgreSQL constraint errors
  if (err.code === '23505') {
    return res.status(409).json({
      success: false,
      code: 'CONFLICT',
      message: 'A record with this unique value already exists.',
    });
  }

  if (err.code === '23503') {
    return res.status(400).json({
      success: false,
      code: 'REFERENCE_ERROR',
      message: 'Referenced record does not exist or cannot be removed while in use.',
    });
  }

  // 3. JWT verification errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      code: 'INVALID_TOKEN',
      message: 'Authentication token is invalid or expired.',
    });
  }

  // 4. Operational AppError vs unexpected internal errors
  const statusCode = err.statusCode || 500;
  const isOperational = Boolean(err.isOperational);

  if (!isOperational && !env.isTest) {
    console.error('Unhandled error:', err);
  }

  return res.status(statusCode).json({
    success: false,
    code: err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    message:
      isOperational || !env.isProduction
        ? err.message || 'An unexpected error occurred'
        : 'Internal server error',
    ...(err.details ? { details: err.details } : {}),
  });
}

module.exports = errorHandler;
