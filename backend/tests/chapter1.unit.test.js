import { describe, expect, it } from 'vitest';
import { computeMealTotals } from '../src/models/foodItem.schema.js';
import { calculateSuggestedTargets } from '../src/services/nutritionCalc.service.js';
import { signAuthToken, verifyAuthToken } from '../src/services/auth.service.js';
import { toLocalDateKey, isValidTimezone } from '../src/utils/timezone.js';
import { registerSchema, loginSchema } from '../src/validators/auth.validator.js';
import { onboardingSchema, updateGoalsSchema } from '../src/validators/user.validator.js';

describe('Chapter 1 Unit Tests — Nutrition, Timezone, Auth & Validators', () => {
  it('validates IANA timezones and computes localDateKey across UTC boundaries', () => {
    expect(isValidTimezone('Asia/Kolkata')).toBe(true);
    expect(isValidTimezone('Not/A_Timezone')).toBe(false);

    const utcMoment = new Date('2026-06-15T20:00:00.000Z');
    expect(toLocalDateKey(utcMoment, 'UTC')).toBe('2026-06-15');
    expect(toLocalDateKey(utcMoment, 'Asia/Kolkata')).toBe('2026-06-16');
  });

  it('calculates Mifflin-St Jeor targets for weight_loss, maintenance, and muscle_gain', () => {
    const base = { age: 28, heightCm: 175, currentWeightKg: 80, gender: 'male', activityLevel: 'moderate' };
    const loss = calculateSuggestedTargets({ ...base, fitnessGoal: 'weight_loss' });
    const maintain = calculateSuggestedTargets({ ...base, fitnessGoal: 'maintenance' });
    const gain = calculateSuggestedTargets({ ...base, fitnessGoal: 'muscle_gain' });

    expect(loss.caloriesTarget).toBeLessThan(maintain.caloriesTarget);
    expect(maintain.caloriesTarget).toBeLessThan(gain.caloriesTarget);
    expect(gain.proteinTargetG).toBe(160);
    expect(gain.waterTargetMl).toBe(2800);
  });

  it('computes meal totals accurately from embedded food items', () => {
    const totals = computeMealTotals([
      { name: 'Roti', quantity: 2, unit: 'piece', calories: 210, protein: 6, carbs: 40, fat: 3, fibre: 4, sugar: 1 },
      { name: 'Dal Tadka', quantity: 1, unit: 'bowl', calories: 180.4, protein: 10.2, carbs: 24, fat: 5.1, fibre: 6, sugar: 2 },
    ]);

    expect(totals).toEqual({
      totalCalories: 390.4,
      totalProtein: 16.2,
      totalCarbs: 64,
      totalFat: 8.1,
      totalFibre: 10,
      totalSugar: 3,
    });
  });

  it('signs and verifies JWT tokens with user subject and email', () => {
    const token = signAuthToken({ _id: '507f1f77bcf86cd799439011', email: 'test@example.com' });
    const decoded = verifyAuthToken(token);
    expect(decoded.sub).toBe('507f1f77bcf86cd799439011');
    expect(decoded.email).toBe('test@example.com');
  });

  it('validates auth and onboarding Zod schemas', () => {
    expect(registerSchema.safeParse({
      name: 'Aarav',
      email: 'AARAV@example.com',
      password: 'Password123!',
      timezone: 'Asia/Kolkata',
    }).success).toBe(true);

    expect(loginSchema.safeParse({ email: 'bad-email', password: '' }).success).toBe(false);

    expect(onboardingSchema.safeParse({
      age: 25,
      heightCm: 175,
      currentWeightKg: 75,
      targetWeightKg: 70,
      activityLevel: 'moderate',
      fitnessGoal: 'weight_loss',
      dietaryPreference: 'vegetarian',
    }).success).toBe(true);

    expect(updateGoalsSchema.safeParse({
      caloriesTarget: 2200,
      proteinTargetG: 150,
      carbsTargetG: 230,
      fatTargetG: 70,
    }).success).toBe(true);
  });
});
