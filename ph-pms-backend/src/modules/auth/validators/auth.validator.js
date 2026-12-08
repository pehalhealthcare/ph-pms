import { z } from 'zod';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100, 'Password must not exceed 100 characters')
  .regex(/[A-Z]/, 'Password must contain at least 1 uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least 1 lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least 1 number')
  .regex(
    /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/,
    'Password must contain at least 1 special character'
  );

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email()
    .max(150)
    .transform((value) =>
      value.toLowerCase()
    ),

  password: z
    .string()
    .min(1)
    .max(200),

  rememberMe: z
    .boolean()
    .optional()
    .default(false),

  captchaToken: z
    .string()
    .max(2000)
    .optional()
    .nullable(),

  deviceId: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable(),
});

export const refreshSchema = z.object({
  refreshToken: z
    .string()
    .min(20),

  deviceId: z
    .string()
    .trim()
    .max(200)
    .optional()
    .nullable(),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Please enter a valid work email address')
    .max(150)
    .transform((value) => value.toLowerCase()),
});

export const verifyResetTokenSchema = z.object({
  token: z
    .string()
    .trim()
    .min(16, 'Invalid reset token')
    .max(256, 'Invalid reset token'),
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(16, 'Invalid reset token')
      .max(256, 'Invalid reset token'),

    newPassword: strongPasswordSchema,

    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) =>
      data.confirmPassword === undefined ||
      data.newPassword === data.confirmPassword,
    {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }
  );

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Current password is required')
      .max(200),

    newPassword: strongPasswordSchema,

    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) =>
      data.confirmPassword === undefined ||
      data.newPassword === data.confirmPassword,
    {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }
  );