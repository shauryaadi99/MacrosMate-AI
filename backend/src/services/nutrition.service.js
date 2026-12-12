import { DailyGoal } from '../models/DailyGoal.model.js';
import { Meal } from '../models/Meal.model.js';
import { WaterLog } from '../models/WaterLog.model.js';
import { WeightLog } from '../models/WeightLog.model.js';
import { ActivityLog } from '../models/ActivityLog.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { toLocalDateKey } from '../utils/timezone.js';

/**
 * Generates an ordered list of YYYY-MM-DD keys ending on `endDateKey`.
 * @param {string} endDateKey
 * @param {number} days
 * @returns {string[]}
 */
function getRecentDateKeys(endDateKey, days) {
  const [y, m, d] = endDateKey.split('-').map(Number);
  const keys = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(y, m - 1, d - i));
    keys.push(dt.toISOString().slice(0, 10));
  }
  return keys;
}

/**
 * Computes consecutive tracking days ending today (or yesterday if nothing logged today yet).
 */
function calculateTrackingStreak(loggedDateKeysSet, todayKey) {
  const [y, m, d] = todayKey.split('-').map(Number);
  let cursor = new Date(Date.UTC(y, m - 1, d));
  if (!loggedDateKeysSet.has(todayKey)) {
    cursor = new Date(Date.UTC(y, m - 1, d - 1));
  }

  let streak = 0;
  while (loggedDateKeysSet.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor = new Date(cursor.getTime() - 86400000);
  }
  return streak;
}

/**
 * Sums confirmed meal macros dynamically so totals never drift from stored Meal items.
 */
function sumMealsNutrition(meals = []) {
  const totals = meals.reduce(
    (acc, meal) => {
      acc.calories += meal.totalCalories || 0;
      acc.protein += meal.totalProtein || 0;
      acc.carbs += meal.totalCarbs || 0;
      acc.fat += meal.totalFat || 0;
      acc.fibre += meal.totalFibre || 0;
      acc.sugar += meal.totalSugar || 0;
      return acc;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0 }
  );

  const r1 = (n) => Math.round(n * 10) / 10;
  return {
    calories: Math.round(totals.calories),
    protein: r1(totals.protein),
    carbs: r1(totals.carbs),
    fat: r1(totals.fat),
    fibre: r1(totals.fibre),
    sugar: r1(totals.sugar),
  };
}

/**
 * Builds effective daily nutrition targets, honoring the user's opt-in exercise calorie rule.
 */
function resolveEffectiveTargets(dailyGoal, user, activities = []) {
  const baseCaloriesTarget = dailyGoal?.caloriesTarget ?? 2000;
  const exerciseCalories = activities.reduce(
    (sum, a) => sum + (a.caloriesBurned || 0),
    0
  );
  const adjustForExercise = Boolean(user.settings?.subtractExerciseCalories);
  const effectiveCaloriesTarget = adjustForExercise
    ? baseCaloriesTarget + exerciseCalories
    : baseCaloriesTarget;

  return {
    caloriesTarget: effectiveCaloriesTarget,
    baseCaloriesTarget,
    proteinTargetG: dailyGoal?.proteinTargetG ?? 120,
    carbsTargetG: dailyGoal?.carbsTargetG ?? 230,
    fatTargetG: dailyGoal?.fatTargetG ?? 65,
    fibreTargetG: dailyGoal?.fibreTargetG ?? 30,
    sugarLimitG: dailyGoal?.sugarLimitG ?? 50,
    waterTargetMl: dailyGoal?.waterTargetMl ?? 2500,
  };
}

/**
 * Aggregates real-time dashboard overview metrics from MongoDB for the user's local date.
 */
export async function getDashboardOverview(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const todayKey = toLocalDateKey(new Date(), user.timezone);
  const last7Keys = getRecentDateKeys(todayKey, 7);
  const startKey = last7Keys[0];

  const [
    dailyGoal,
    todayMeals,
    todayWaterLogs,
    latestWeight,
    recentMeals,
    allMealDateKeys,
    todayActivities,
  ] = await Promise.all([
    DailyGoal.findOne({ userId: user._id }),
    Meal.find({ userId: user._id, localDateKey: todayKey }).sort({ date: -1 }),
    WaterLog.find({ userId: user._id, localDateKey: todayKey }),
    WeightLog.findOne({ userId: user._id }).sort({ localDateKey: -1, date: -1 }),
    Meal.find({
      userId: user._id,
      localDateKey: { $gte: startKey, $lte: todayKey },
    }).select('localDateKey totalCalories'),
    Meal.distinct('localDateKey', { userId: user._id }),
    user.settings?.subtractExerciseCalories
      ? ActivityLog.find({ userId: user._id, localDateKey: todayKey }).select('caloriesBurned')
      : Promise.resolve([]),
  ]);

  const consumed = sumMealsNutrition(todayMeals);
  const targets = resolveEffectiveTargets(dailyGoal, user, todayActivities);
  const remainingCalories = Math.max(0, targets.caloriesTarget - consumed.calories);
  const waterIntakeMl = todayWaterLogs.reduce((sum, log) => sum + (log.amountMl || 0), 0);

  // Weekly calorie average across days with at least one logged meal in the last 7 days
  const dailyCalorieMap = new Map();
  for (const meal of recentMeals) {
    dailyCalorieMap.set(
      meal.localDateKey,
      (dailyCalorieMap.get(meal.localDateKey) || 0) + (meal.totalCalories || 0)
    );
  }
  const activeDaysCount = dailyCalorieMap.size;
  const total7dCalories = Array.from(dailyCalorieMap.values()).reduce((a, b) => a + b, 0);
  const weeklyCalorieAverage = activeDaysCount > 0 ? Math.round(total7dCalories / activeDaysCount) : 0;

  const calorieProgress = Math.min(1, consumed.calories / Math.max(1, targets.caloriesTarget));
  const proteinProgress = Math.min(1, consumed.protein / Math.max(1, targets.proteinTargetG));
  const carbsProgress = Math.min(1, consumed.carbs / Math.max(1, targets.carbsTargetG));
  const fatProgress = Math.min(1, consumed.fat / Math.max(1, targets.fatTargetG));
  const goalCompletionPct = Math.round(
    ((calorieProgress + proteinProgress + carbsProgress + fatProgress) / 4) * 100
  );

  const trackingStreak = calculateTrackingStreak(new Set(allMealDateKeys), todayKey);

  return {
    localDateKey: todayKey,
    timezone: user.timezone,
    targets,
    consumed,
    remainingCalories,
    waterIntakeMl,
    currentWeightKg: latestWeight?.weightKg ?? user.currentWeightKg ?? null,
    targetWeightKg: user.targetWeightKg ?? null,
    weeklyCalorieAverage,
    goalCompletionPct,
    trackingStreak,
    todayMeals,
  };
}

/**
 * Calculates timezone-aware daily nutrition totals and grouped meals for a given date key.
 * Totals are aggregated dynamically from confirmed Meal documents so they never drift.
 * @param {string} userId
 * @param {string} [dateKey] - YYYY-MM-DD in user's local timezone
 */
export async function getDailyNutritionSummary(userId, dateKey) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const targetDateKey = dateKey || toLocalDateKey(new Date(), user.timezone);

  const [dailyGoal, meals, activities] = await Promise.all([
    DailyGoal.findOne({ userId: user._id }),
    Meal.find({ userId: user._id, localDateKey: targetDateKey }).sort({ date: 1 }),
    user.settings?.subtractExerciseCalories
      ? ActivityLog.find({ userId: user._id, localDateKey: targetDateKey }).select('caloriesBurned')
      : Promise.resolve([]),
  ]);

  const consumed = sumMealsNutrition(meals);
  const targets = resolveEffectiveTargets(dailyGoal, user, activities);

  const groupedMeals = {
    breakfast: [],
    lunch: [],
    evening_snacks: [],
    dinner: [],
    custom: [],
  };

  for (const meal of meals) {
    const slot = groupedMeals[meal.mealType] ? meal.mealType : 'custom';
    groupedMeals[slot].push(meal);
  }

  return {
    localDateKey: targetDateKey,
    timezone: user.timezone,
    targets,
    consumed,
    remainingCalories: Math.max(0, targets.caloriesTarget - consumed.calories),
    mealsCount: meals.length,
    groupedMeals,
    meals,
  };
}
