import { describe, expect, it, vi } from 'vitest';
import { getDailyNutritionSummary } from '../src/services/nutrition.service.js';
import { createSavedMealSchema } from '../src/services/savedMeal.service.js';
import { User } from '../src/models/User.model.js';
import { DailyGoal } from '../src/models/DailyGoal.model.js';
import { Meal } from '../src/models/Meal.model.js';

describe('Chapter 5 Unit Tests — Daily Macro Summary & Saved Meals', () => {
  it('groups meals by category and sums calories, macros, fibre, and sugar dynamically', async () => {
    const userSpy = vi.spyOn(User, 'findById').mockResolvedValue({
      _id: 'user-1',
      timezone: 'Asia/Kolkata',
    });
    const goalSpy = vi.spyOn(DailyGoal, 'findOne').mockResolvedValue({
      caloriesTarget: 2200,
      proteinTargetG: 150,
      carbsTargetG: 240,
      fatTargetG: 70,
      fibreTargetG: 32,
      sugarLimitG: 45,
      waterTargetMl: 2800,
    });
    const mealSpy = vi.spyOn(Meal, 'find').mockReturnValue({
      sort: vi.fn().mockResolvedValue([
        {
          _id: 'm1',
          mealType: 'breakfast',
          totalCalories: 420,
          totalProtein: 22.5,
          totalCarbs: 50,
          totalFat: 12.2,
          totalFibre: 6.1,
          totalSugar: 4.5,
        },
        {
          _id: 'm2',
          mealType: 'dinner',
          totalCalories: 610,
          totalProtein: 34.2,
          totalCarbs: 68,
          totalFat: 18.4,
          totalFibre: 8.4,
          totalSugar: 3.2,
        },
      ]),
    });

    const summary = await getDailyNutritionSummary('user-1', '2026-12-12');

    expect(summary.localDateKey).toBe('2026-12-12');
    expect(summary.consumed).toEqual({
      calories: 1030,
      protein: 56.7,
      carbs: 118,
      fat: 30.6,
      fibre: 14.5,
      sugar: 7.7,
    });
    expect(summary.remainingCalories).toBe(1170);
    expect(summary.groupedMeals.breakfast).toHaveLength(1);
    expect(summary.groupedMeals.dinner).toHaveLength(1);
    expect(summary.groupedMeals.lunch).toHaveLength(0);

    userSpy.mockRestore();
    goalSpy.mockRestore();
    mealSpy.mockRestore();
  });

  it('validates createSavedMealSchema', () => {
    expect(
      createSavedMealSchema.safeParse({
        name: 'Morning Oats Bowl',
        mealType: 'breakfast',
        foodItems: [
          {
            name: 'Rolled Oats',
            quantity: 60,
            unit: 'g',
            calories: 230,
            protein: 8,
            carbs: 40,
            fat: 4,
          },
        ],
      }).success
    ).toBe(true);

    expect(
      createSavedMealSchema.safeParse({ name: '', foodItems: [] }).success
    ).toBe(false);
  });
});
