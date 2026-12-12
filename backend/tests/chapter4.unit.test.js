import { describe, expect, it, vi } from 'vitest';
import {
  analyzeFoodInput,
  normalizeFoodAnalysisResult,
  parseBase64Image,
} from '../src/services/foodAnalysis.service.js';
import { User } from '../src/models/User.model.js';
import { createMealSchema, listMealsQuerySchema } from '../src/validators/meal.validator.js';

describe('Chapter 4 Unit Tests — Food Scanner, Normalization & Meal Validation', () => {
  it('extracts mimeType and base64 payload from data URLs', () => {
    const parsed = parseBase64Image('data:image/png;base64,iVBORw0KGgo=');
    expect(parsed).toEqual({ mimeType: 'image/png', base64: 'iVBORw0KGgo=' });

    const plain = parseBase64Image('abc123', 'image/webp');
    expect(plain).toEqual({ mimeType: 'image/webp', base64: 'abc123' });
  });

  it('normalizes multi-item Indian meal JSON and recomputes totals deterministically', () => {
    const normalized = normalizeFoodAnalysisResult(
      {
        mealTitle: 'Indian Thali',
        suggestedMealType: 'lunch',
        items: [
          {
            name: 'Whole Wheat Roti',
            quantity: 2,
            unit: 'piece',
            calories: 210,
            protein: 6.4,
            carbs: 42,
            fat: 2.2,
            fibre: 4.8,
            sugar: 1.0,
          },
          {
            name: 'Yellow Dal',
            quantity: 1,
            unit: 'bowl',
            calories: 185,
            protein: 10.5,
            carbs: 24,
            fat: 4.5,
            fibre: 5.5,
            sugar: 1.5,
          },
        ],
        needsClarification: true,
        clarificationQuestions: ['How much ghee was added on the rotis?'],
      },
      { provider: 'gemini', model: 'gemini-2.5-flash', fallbackUsed: false }
    );

    expect(normalized.mealTitle).toBe('Indian Thali');
    expect(normalized.suggestedMealType).toBe('lunch');
    expect(normalized.totals).toEqual({
      totalCalories: 395,
      totalProtein: 16.9,
      totalCarbs: 66,
      totalFat: 6.7,
      totalFibre: 10.3,
      totalSugar: 2.5,
    });
    expect(normalized.needsClarification).toBe(true);
    expect(normalized.disclaimer).toMatch(/approximate/i);
    expect(normalized.aiMeta.providerUsed).toBe('gemini');
  });

  it('requires image or description and forwards context to the AI orchestrator', async () => {
    await expect(
      analyzeFoodInput('user-1', { description: '', imageBase64: '' })
    ).rejects.toMatchObject({ statusCode: 400 });

    const findSpy = vi.spyOn(User, 'findById').mockResolvedValue({
      _id: 'user-1',
      dietaryPreference: 'vegetarian',
    });

    const mockOrchestrator = vi.fn().mockResolvedValue({
      provider: 'groq',
      model: 'llama-3.3-70b-versatile',
      fallbackUsed: true,
      attemptedProviders: ['gemini', 'groq'],
      json: {
        mealTitle: 'Poha Breakfast',
        suggestedMealType: 'breakfast',
        items: [
          {
            name: 'Kanda Poha',
            quantity: 1,
            unit: 'bowl',
            calories: 270,
            protein: 5.5,
            carbs: 48,
            fat: 6.2,
            fibre: 3.1,
            sugar: 2.4,
          },
        ],
        needsClarification: false,
        clarificationQuestions: [],
      },
    });

    const result = await analyzeFoodInput(
      'user-1',
      { description: '1 bowl poha', clarification: 'with peanuts' },
      mockOrchestrator
    );

    expect(mockOrchestrator).toHaveBeenCalledTimes(1);
    const callArg = mockOrchestrator.mock.calls[0][0];
    expect(callArg.payload.userPrompt).toMatch(/vegetarian/i);
    expect(callArg.payload.userPrompt).toContain('with peanuts');
    expect(result.aiMeta.providerUsed).toBe('groq');
    expect(result.aiMeta.fallbackUsed).toBe(true);

    findSpy.mockRestore();
  });

  it('validates createMealSchema and listMealsQuerySchema', () => {
    expect(
      createMealSchema.safeParse({
        mealType: 'dinner',
        title: 'Paneer Bhurji & Roti',
        foodItems: [
          {
            name: 'Paneer Bhurji',
            quantity: 1,
            unit: 'bowl',
            calories: 320,
            protein: 18,
            carbs: 8,
            fat: 24,
          },
        ],
        aiProviderUsed: 'gemini',
      }).success
    ).toBe(true);

    expect(createMealSchema.safeParse({ mealType: 'dinner', foodItems: [] }).success).toBe(false);
    expect(listMealsQuerySchema.safeParse({ date: '2026-12-12' }).success).toBe(true);
    expect(listMealsQuerySchema.safeParse({ date: '12/12/2026' }).success).toBe(false);
  });
});
