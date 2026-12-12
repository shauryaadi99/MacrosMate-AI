import { z } from 'zod';
import { isValidTimezone } from '../utils/timezone.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters'),
  timezone: z
    .string()
    .trim()
    .optional()
    .default('UTC')
    .refine((tz) => isValidTimezone(tz), 'Invalid IANA timezone'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});
