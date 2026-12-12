import { z } from 'zod';

const dateKeyRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createWeightSchema = z.object({
  weightKg: z.coerce.number().min(20).max(400),
  date: z.string().datetime().optional(),
  note: z.string().trim().max(250).optional().default(''),
});

export const updateWeightSchema = z.object({
  weightKg: z.coerce.number().min(20).max(400).optional(),
  date: z.string().datetime().optional(),
  note: z.string().trim().max(250).optional(),
});

export const createWaterSchema = z.object({
  amountMl: z.coerce.number().min(10).max(5000),
  date: z.string().datetime().optional(),
});

export const createActivitySchema = z.object({
  activityType: z.enum([
    'walking',
    'running',
    'cycling',
    'gym',
    'yoga',
    'swimming',
    'sports',
    'other',
  ]),
  title: z.string().trim().max(120).optional().default(''),
  durationMin: z.coerce.number().int().min(1).max(1440),
  distanceKm: z.coerce.number().min(0).max(500).nullable().optional(),
  caloriesBurned: z.coerce.number().min(0).max(10000).optional().default(0),
  date: z.string().datetime().optional(),
  notes: z.string().trim().max(300).optional().default(''),
});

export const updateSettingsSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']).optional(),
  aiMode: z.enum(['auto', 'gemini_only', 'groq_only']).optional(),
  subtractExerciseCalories: z.boolean().optional(),
  mealReminders: z
    .object({
      enabled: z.boolean().optional(),
      breakfastTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      lunchTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      dinnerTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    })
    .optional(),
});

export const analyticsQuerySchema = z.object({
  range: z.enum(['7d', '30d', 'custom']).optional().default('7d'),
  startDate: z.string().regex(dateKeyRegex).optional(),
  endDate: z.string().regex(dateKeyRegex).optional(),
});
