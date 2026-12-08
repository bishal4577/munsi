const { z } = require('zod');

const updateSettingsSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  currency: z.string().trim().length(3).toUpperCase().optional(),
  dateFormat: z.enum(['YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY']).optional(),
  emailNotifications: z.boolean().optional(),
  repaymentReminders: z.boolean().optional(),
  openingBalance: z
    .union([z.number(), z.string()])
    .transform((val) => Number(val))
    .refine((val) => !Number.isNaN(val) && val >= 0, {
      message: 'Opening balance must be a non-negative number',
    })
    .optional(),
});

module.exports = {
  updateSettingsSchema,
};
