const { z } = require('zod');
const { positiveAmountSchema, dateStringSchema } = require('./transaction.validator');

const createLendingSchema = z
  .object({
    borrowerName: z.string().trim().min(1, 'Borrower name is required').max(120),
    borrowerContact: z.string().trim().max(120).optional().default(''),
    amount: positiveAmountSchema,
    lendingDate: dateStringSchema,
    expectedRepaymentDate: dateStringSchema.optional().nullable(),
    paymentMethod: z.string().trim().min(1).max(50).optional().default('cash'),
    notes: z.string().trim().max(2000).optional().default(''),
  })
  .refine((data) => !data.expectedRepaymentDate || data.expectedRepaymentDate >= data.lendingDate, {
    message: 'Expected repayment date cannot be earlier than lending date',
    path: ['expectedRepaymentDate'],
  });

const createBorrowingSchema = z
  .object({
    lenderName: z.string().trim().min(1, 'Lender name is required').max(120),
    lenderContact: z.string().trim().max(120).optional().default(''),
    amount: positiveAmountSchema,
    borrowingDate: dateStringSchema,
    expectedRepaymentDate: dateStringSchema.optional().nullable(),
    paymentMethod: z.string().trim().min(1).max(50).optional().default('cash'),
    notes: z.string().trim().max(2000).optional().default(''),
  })
  .refine(
    (data) => !data.expectedRepaymentDate || data.expectedRepaymentDate >= data.borrowingDate,
    {
      message: 'Expected repayment date cannot be earlier than borrowing date',
      path: ['expectedRepaymentDate'],
    }
  );

const createRepaymentSchema = z.object({
  amount: positiveAmountSchema,
  repaymentDate: dateStringSchema,
  paymentMethod: z.string().trim().min(1).max(50).optional().default('cash'),
  notes: z.string().trim().max(2000).optional().default(''),
  idempotencyKey: z.string().trim().max(120).optional().nullable(),
});

module.exports = {
  createLendingSchema,
  createBorrowingSchema,
  createRepaymentSchema,
};
