const { z } = require('zod');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must not exceed 128 characters');

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: passwordSchema,
  currency: z.string().trim().length(3).toUpperCase().optional().default('USD'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  mfaCode: z.string().trim().min(6).max(16).optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

const verifyEmailSchema = z.object({
  token: z.string().trim().min(10, 'Verification token is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required'),
  newPassword: passwordSchema,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
});

const mfaVerifySchema = z.object({
  code: z.string().trim().min(6, 'MFA code is required').max(16),
});

const mfaDisableSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  code: z.string().trim().min(6, 'MFA or recovery code is required').max(16),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateProfileSchema,
  mfaVerifySchema,
  mfaDisableSchema,
};
