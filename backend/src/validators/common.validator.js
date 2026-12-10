const { z } = require('zod');

const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid resource UUID'),
});

const dateParamSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const reportQuerySchema = z.object({
  startDate: dateParamSchema.optional(),
  endDate: dateParamSchema.optional(),
  format: z.enum(['json', 'csv', 'pdf']).optional().default('json'),
});

module.exports = {
  uuidParamSchema,
  reportQuerySchema,
};
