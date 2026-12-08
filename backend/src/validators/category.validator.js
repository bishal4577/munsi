const { z } = require('zod');

const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(80),
  type: z.enum(['income', 'expense']),
  icon: z.string().trim().min(1).max(50).optional().default('tag'),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .optional()
    .default('#4338ca'),
});

const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  icon: z.string().trim().min(1).max(50).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .optional(),
  isArchived: z.boolean().optional(),
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
};
