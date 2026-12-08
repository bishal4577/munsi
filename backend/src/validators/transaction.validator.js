const { z } = require('zod');

const positiveAmountSchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((val) => !Number.isNaN(val) && val > 0, {
    message: 'Amount must be greater than 0',
  });

const dateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

const createExpenseSchema = z.object({
  amount: positiveAmountSchema,
  categoryId: z.string().uuid('Valid categoryId is required'),
  transactionDate: dateStringSchema,
  paymentMethod: z.string().trim().min(1).max(50).optional().default('cash'),
  description: z.string().trim().max(255).optional().default(''),
  notes: z.string().trim().max(2000).optional().default(''),
  receiptUrl: z.string().trim().url('receiptUrl must be a valid URL').optional().nullable(),
});

const updateExpenseSchema = createExpenseSchema.partial();

const createIncomeSchema = z.object({
  amount: positiveAmountSchema,
  source: z.string().trim().min(1, 'Income source is required').max(120),
  categoryId: z.string().uuid('Valid categoryId is required'),
  transactionDate: dateStringSchema,
  paymentMethod: z.string().trim().min(1).max(50).optional().default('bank_transfer'),
  description: z.string().trim().max(255).optional().default(''),
  notes: z.string().trim().max(2000).optional().default(''),
});

const updateIncomeSchema = createIncomeSchema.partial();

module.exports = {
  positiveAmountSchema,
  dateStringSchema,
  createExpenseSchema,
  updateExpenseSchema,
  createIncomeSchema,
  updateIncomeSchema,
};
