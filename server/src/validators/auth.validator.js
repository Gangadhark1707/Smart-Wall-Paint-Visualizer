const { z } = require('zod');

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long')
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: z.string().min(1, 'Password is required').max(128)
  })
  .strict();

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    currentPassword: z.string().min(1).max(128).optional(),
    newPassword: z.string().min(8).max(128).optional()
  })
  .strict()
  .refine(
    (data) => !(data.newPassword && !data.currentPassword),
    { message: 'currentPassword is required when setting a newPassword', path: ['currentPassword'] }
  );

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema
};
