import { describe, expect, it, vi } from 'vitest';
import {
  askNutritionAssistant,
  assistantChatSchema,
  buildUserNutritionContext,
} from '../src/services/nutritionAssistant.service.js';
import { describeDietaryPreference } from '../src/utils/dietary.js';

describe('Chapter 7 Unit Tests — AI Nutrition Assistant & Grounded Context', () => {
  it('builds grounded user nutrition context from real DB summaries', () => {
    const ctx = buildUserNutritionContext({
      user: {
        name: 'Aarav',
        fitnessGoal: 'muscle_gain',
        dietaryPreference: 'vegetarian',
        activityLevel: 'active',
        currentWeightKg: 74,
        targetWeightKg: 78,
        timezone: 'Asia/Kolkata',
      },
      todaySummary: {
        localDateKey: '2026-12-12',
        targets: { caloriesTarget: 2600, proteinTargetG: 150, carbsTargetG: 310, fatTargetG: 80 },
        consumed: { calories: 1400, protein: 82, carbs: 165, fat: 42 },
        remainingCalories: 1200,
        meals: [
          {
            mealType: 'lunch',
            title: 'Paneer Thali',
            totalCalories: 750,
            totalProtein: 38,
            totalCarbs: 80,
            totalFat: 28,
            foodItems: [{ name: 'Paneer Sabzi', quantity: 1, unit: 'bowl' }],
          },
        ],
      },
      weeklyAnalytics: {
        rangeStart: '2026-12-06',
        rangeEnd: '2026-12-12',
        activeDaysCount: 6,
        averages: { calories: 2450, protein: 142, carbs: 290, fat: 75 },
        comparison: { caloriesDelta: 120, proteinDelta: 10 },
        goalStats: { daysMetProteinTarget: 5, consistencyPct: 86 },
        dailySeries: [],
      },
      waterSummary: { totalMl: 2000 },
    });

    expect(ctx.profile.dietaryPreference).toBe('vegetarian');
    expect(ctx.today.remainingProteinG).toBe(68);
    expect(ctx.today.mealsLoggedToday).toHaveLength(1);
    expect(ctx.last7Days.averages.calories).toBe(2450);
  });

  it('passes verified user nutrition snapshot to orchestrator and returns grounded response', async () => {
    const mockOrchestrator = vi.fn().mockResolvedValue({
      text: 'You have consumed 82g of protein today and need 68g more.',
      provider: 'gemini',
      fallbackUsed: false,
    });

    const result = await askNutritionAssistant(
      'user-1',
      [{ role: 'user', content: 'How much protein have I consumed today?' }],
      {
        orchestratorFn: mockOrchestrator,
        contextLoader: async () => ({
          profile: { dietaryPreference: 'vegetarian' },
          today: {
            dateKey: '2026-12-12',
            targets: { caloriesTarget: 2600, proteinTargetG: 150 },
            consumed: { calories: 1400, protein: 82 },
          },
        }),
      }
    );

    expect(mockOrchestrator).toHaveBeenCalledTimes(1);
    const callArg = mockOrchestrator.mock.calls[0][0];
    expect(callArg.payload.systemPrompt).toContain('vegetarian');
    expect(callArg.payload.systemPrompt).toContain('"protein": 82');
    expect(result.providerUsed).toBe('gemini');
    expect(result.contextSummary.consumedProtein).toBe(82);
  });

  it('explains non_vegetarian as inclusive of both vegetarian and non-vegetarian foods', () => {
    const desc = describeDietaryPreference('non_vegetarian');
    expect(desc).toMatch(/both vegetarian and non-vegetarian/i);
    expect(desc).toMatch(/never restrict to meat-only/i);
  });

  it('validates assistantChatSchema', () => {
    expect(
      assistantChatSchema.safeParse({
        messages: [{ role: 'user', content: 'Suggest a dinner under 500 kcal' }],
      }).success
    ).toBe(true);
    expect(assistantChatSchema.safeParse({ messages: [] }).success).toBe(false);
  });
});
