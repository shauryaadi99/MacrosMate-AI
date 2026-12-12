import { z } from 'zod';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { describeDietaryPreference } from '../utils/dietary.js';
import { runOrchestratedAI } from './ai/orchestrator.service.js';
import { getDailyNutritionSummary } from './nutrition.service.js';
import { getNutritionAnalytics } from './analytics.service.js';
import { getWaterSummary } from './tracking.service.js';

export const assistantChatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      })
    )
    .min(1, 'At least one user message is required')
    .max(20),
});

/**
 * Builds a verified, non-fabricated JSON context snapshot from the user's real DB records.
 */
export function buildUserNutritionContext({ user, todaySummary, weeklyAnalytics, waterSummary }) {
  return {
    profile: {
      name: user.name,
      fitnessGoal: user.fitnessGoal,
      dietaryPreference: user.dietaryPreference,
      activityLevel: user.activityLevel,
      currentWeightKg: user.currentWeightKg ?? null,
      targetWeightKg: user.targetWeightKg ?? null,
      timezone: user.timezone,
    },
    today: {
      dateKey: todaySummary.localDateKey,
      targets: todaySummary.targets,
      consumed: todaySummary.consumed,
      remainingCalories: todaySummary.remainingCalories,
      remainingProteinG: Math.max(
        0,
        Math.round((todaySummary.targets.proteinTargetG - todaySummary.consumed.protein) * 10) / 10
      ),
      waterIntakeMl: waterSummary.totalMl,
      mealsLoggedToday: todaySummary.meals.map((m) => ({
        mealType: m.mealType,
        title: m.title,
        calories: m.totalCalories,
        protein: m.totalProtein,
        carbs: m.totalCarbs,
        fat: m.totalFat,
        items: m.foodItems.map((f) => `${f.name} (${f.quantity} ${f.unit})`),
      })),
    },
    last7Days: {
      rangeStart: weeklyAnalytics.rangeStart,
      rangeEnd: weeklyAnalytics.rangeEnd,
      activeDaysCount: weeklyAnalytics.activeDaysCount,
      averages: weeklyAnalytics.averages,
      comparisonWithPrevious7Days: weeklyAnalytics.comparison,
      goalStats: weeklyAnalytics.goalStats,
      dailyTotals: weeklyAnalytics.dailySeries.map((d) => ({
        date: d.dateKey,
        calories: d.calories,
        protein: d.protein,
        carbs: d.carbs,
        fat: d.fat,
        mealsCount: d.mealsCount,
      })),
    },
  };
}

/**
 * Answers conversational nutrition questions strictly grounded in the user's real database records.
 */
export async function askNutritionAssistant(
  userId,
  messages,
  {
    orchestratorFn = runOrchestratedAI,
    contextLoader = null,
  } = {}
) {
  let context;
  if (contextLoader) {
    context = await contextLoader(userId);
  } else {
    const [user, todaySummary, weeklyAnalytics, waterSummary] = await Promise.all([
      User.findById(userId),
      getDailyNutritionSummary(userId),
      getNutritionAnalytics(userId, { range: '7d' }),
      getWaterSummary(userId),
    ]);
    if (!user) throw new ApiError(404, 'User not found');
    context = buildUserNutritionContext({
      user,
      todaySummary,
      weeklyAnalytics,
      waterSummary,
    });
  }

  const dietaryGuide = describeDietaryPreference(context.profile.dietaryPreference);

  const systemPrompt = `You are MacroMate AI, a supportive, evidence-based personal nutrition assistant.
You MUST follow these strict rules:
1. Base EVERY statistic, meal reference, and progress observation ONLY on the verified user database snapshot below.
2. NEVER invent or guess logged meals, calories, macros, or historical trends that are not present in the snapshot. If no meals are logged for a day, state that clearly.
3. Respect the user's dietary profile (${dietaryGuide}). If the user explicitly asks for a specific meal style (such as vegetarian, vegan, high-protein, etc.), ALWAYS fulfill their request directly.
4. Provide practical, non-medical nutrition guidance (do not diagnose or prescribe medical treatments).
5. Keep answers concise, clear, and actionable.

VERIFIED USER NUTRITION SNAPSHOT:
${JSON.stringify(context, null, 2)}`;

  const aiResult = await orchestratorFn({
    userId,
    operation: 'generateChatText',
    payload: {
      systemPrompt,
      messages,
      timeoutMs: 25000,
    },
  });

  return {
    reply: aiResult.text,
    providerUsed: aiResult.provider,
    fallbackUsed: aiResult.fallbackUsed,
    fallbackReason: aiResult.fallbackReason || null,
    contextSummary: {
      dateKey: context.today.dateKey,
      consumedCalories: context.today.consumed.calories,
      caloriesTarget: context.today.targets.caloriesTarget,
      consumedProtein: context.today.consumed.protein,
      proteinTargetG: context.today.targets.proteinTargetG,
    },
  };
}

/**
 * Generates an AI-powered weekly nutrition report strictly from database analytics.
 */
export async function generateWeeklyNutritionReport(
  userId,
  { orchestratorFn = runOrchestratedAI } = {}
) {
  const [user, weeklyAnalytics] = await Promise.all([
    User.findById(userId),
    getNutritionAnalytics(userId, { range: '7d' }),
  ]);
  if (!user) throw new ApiError(404, 'User not found');

  const systemPrompt = `You are MacroMate AI generating a concise, motivating Weekly Nutrition Report.
Write 3 to 5 clear sentences summarizing the user's actual 7-day nutrition data, protein adherence, and comparison with the previous 7 days.
Do NOT invent any numbers. Use ONLY the exact numbers in the analytics JSON below. Respect their fitness goal (${user.fitnessGoal}) and dietary profile (${describeDietaryPreference(user.dietaryPreference)}).

WEEKLY ANALYTICS JSON:
${JSON.stringify(
  {
    rangeStart: weeklyAnalytics.rangeStart,
    rangeEnd: weeklyAnalytics.rangeEnd,
    activeDaysCount: weeklyAnalytics.activeDaysCount,
    targets: weeklyAnalytics.targets,
    averages: weeklyAnalytics.averages,
    comparison: weeklyAnalytics.comparison,
    goalStats: weeklyAnalytics.goalStats,
  },
  null,
  2
)}`;

  const aiResult = await orchestratorFn({
    userId,
    operation: 'generateChatText',
    payload: {
      systemPrompt,
      messages: [{ role: 'user', content: 'Generate my weekly nutrition report.' }],
      timeoutMs: 25000,
    },
  });

  return {
    report: aiResult.text,
    providerUsed: aiResult.provider,
    fallbackUsed: aiResult.fallbackUsed,
    analyticsSnapshot: {
      rangeStart: weeklyAnalytics.rangeStart,
      rangeEnd: weeklyAnalytics.rangeEnd,
      averages: weeklyAnalytics.averages,
      goalStats: weeklyAnalytics.goalStats,
      comparison: weeklyAnalytics.comparison,
    },
  };
}

/**
 * Generates diet-aware meal recommendations tailored to today's remaining macros.
 */
export async function generateMealRecommendations(
  userId,
  { orchestratorFn = runOrchestratedAI } = {}
) {
  const [user, todaySummary] = await Promise.all([
    User.findById(userId),
    getDailyNutritionSummary(userId),
  ]);
  if (!user) throw new ApiError(404, 'User not found');

  const remainingProteinG = Math.max(
    0,
    Math.round(todaySummary.targets.proteinTargetG - todaySummary.consumed.protein)
  );

  const dietaryGuide = describeDietaryPreference(user.dietaryPreference);

  const systemPrompt = `You are MacroMate AI, a nutrition planner.
Suggest 3 practical meal ideas tailored to the user's dietary profile (${dietaryGuide}) and remaining macro budget for today.
For non_vegetarian users, provide a balanced mix of vegetarian and non-vegetarian options (do not restrict to meat-only).
Return ONLY valid JSON matching:
{
  "recommendations": [
    {
      "name": "string",
      "mealType": "breakfast | lunch | evening_snacks | dinner",
      "description": "string",
      "estimatedCalories": number,
      "estimatedProteinG": number,
      "estimatedCarbsG": number,
      "estimatedFatG": number
    }
  ]
}`;

  const userPrompt = `Fitness goal: ${user.fitnessGoal}. Dietary profile: ${dietaryGuide}. Remaining calories today: ${todaySummary.remainingCalories} kcal. Remaining protein today: ${remainingProteinG} g. Provide 3 realistic meal ideas.`;

  const aiResult = await orchestratorFn({
    userId,
    operation: 'generateStructuredJson',
    payload: {
      systemPrompt,
      userPrompt,
      timeoutMs: 25000,
    },
  });

  const recs = Array.isArray(aiResult.json?.recommendations)
    ? aiResult.json.recommendations
    : [];

  return {
    recommendations: recs,
    providerUsed: aiResult.provider,
    fallbackUsed: aiResult.fallbackUsed,
  };
}
