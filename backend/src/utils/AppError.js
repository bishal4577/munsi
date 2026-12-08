/**
 * Operational application error class.
 *
 * Developer Note (Intermediate):
 * Throw `new AppError('Message', 400)` from services or middlewares for
 * expected client/business errors (validation, unauthorized, not found, conflict).
 * The centralized errorHandler middleware converts these into clean JSON responses.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
