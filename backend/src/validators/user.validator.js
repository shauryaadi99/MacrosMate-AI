import { z } from 'zod';
import { isValidTimezone } from '../utils/timezone.js';

const genderEnum = z.enum(['male', 'female', 'other', 'prefer_not_to_say']);
const activityEnum = z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']);
const fitnessGoalEnum = z.enum(['weight_loss', 'maintenance', 'muscle_gain']);
const dietaryEnum = z.enum([
  'vegetarian',
  'non_vegetarian',
  'vegan',
  'eggetarian',
  'pescatarian',
  'other',
]);

export const onboardingSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  age: z.coerce.number().int().min(13).max(120),
  heightCm: z.coerce.number().min(50).max(275),
  currentWeightKg: z.coerce.number().min(20).max(400),
  targetWeightKg: z.coerce.number().min(20).max(400),
  gender: genderEnum.optional().default('prefer_not_to_say'),
  activityLevel: activityEnum,
  fitnessGoal: fitnessGoalEnum,
  dietaryPreference: dietaryEnum,
  timezone: z
    .string()
    .trim()
    .optional()
    .refine((tz) => tz === undefined || isValidTimezone(tz), 'Invalid IANA timezone'),
});

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    age: z.coerce.number().int().min(13).max(120).optional(),
    heightCm: z.coerce.number().min(50).max(275).optional(),
    currentWeightKg: z.coerce.number().min(20).max(400).optional(),
    targetWeightKg: z.coerce.number().min(20).max(400).optional(),
    gender: genderEnum.optional(),
    activityLevel: activityEnum.optional(),
    fitnessGoal: fitnessGoalEnum.optional(),
    dietaryPreference: dietaryEnum.optional(),
    timezone: z
      .string()
      .trim()
      .refine((tz) => isValidTimezone(tz), 'Invalid IANA timezone')
      .optional(),
    recalculateTargets: z.boolean().optional().default(false),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateGoalsSchema = z.object({
  caloriesTarget: z.coerce.number().min(800).max(10000),
  proteinTargetG: z.coerce.number().min(10).max(600),
  carbsTargetG: z.coerce.number().min(10).max(1200),
  fatTargetG: z.coerce.number().min(10).max(400),
  fibreTargetG: z.coerce.number().min(5).max(150).optional(),
  sugarLimitG: z.coerce.number().min(5).max(300).optional(),
  waterTargetMl: z.coerce.number().min(500).max(10000).optional(),
});
