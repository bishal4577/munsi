const AppError = require('../utils/AppError');

/**
 * Zod Request Validation Middleware Factory.
 *
 * Developer Note (Intermediate):
 * Always validate incoming `body`, `query`, or `params` BEFORE reaching the
 * controller so controllers & services only ever receive sanitized, typed data.
 *
 * @param {import('zod').ZodSchema} schema
 * @param {'body' | 'query' | 'params'} [source='body']
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const errors = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', errors));
    }

    req[source] = parsed.data;
    return next();
  };
}

module.exports = validate;
