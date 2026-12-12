import { Meal } from '../models/Meal.model.js';
import { WeightLog } from '../models/WeightLog.model.js';
import { WaterLog } from '../models/WaterLog.model.js';
import { ActivityLog } from '../models/ActivityLog.model.js';
import { DailyGoal } from '../models/DailyGoal.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { toLocalDateKey } from '../utils/timezone.js';

/**
 * Generates an inclusive array of YYYY-MM-DD keys from startKey to endKey.
 */
export function buildDateRangeKeys(startKey, endKey) {
  const [sy, sm, sd] = startKey.split('-').map(Number);
  const [ey, em, ed] = endKey.split('-').map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);

  if (end < start) {
    throw new ApiError(400, 'endDate must be on or after startDate');
  }

  const maxSpanDays = 180;
  const totalDays = Math.floor((end - start) / 86400000) + 1;
  if (totalDays > maxSpanDays) {
    throw new ApiError(400, `Date range cannot exceed ${maxSpanDays} days`);
  }

  const keys = [];
  for (let i = 0; i < totalDays; i += 1) {
    keys.push(new Date(start + i * 86400000).toISOString().slice(0, 10));
  }
  return keys;
}

function shiftKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
}

/**
 * Pure analytics builder turning raw MongoDB documents into chart-ready series,
 * period comparisons, macro distribution, and goal completion statistics.
 */
export function buildAnalyticsReportData({
  dateKeys,
  meals = [],
  previousMeals = [],
  weightLogs = [],
  waterLogs = [],
  activityLogs = [],
  dailyGoal,
}) {
  const targets = {
    caloriesTarget: dailyGoal?.caloriesTarget ?? 2000,
    proteinTargetG: dailyGoal?.proteinTargetG ?? 120,
    carbsTargetG: dailyGoal?.carbsTargetG ?? 230,
    fatTargetG: dailyGoal?.fatTargetG ?? 65,
    waterTargetMl: dailyGoal?.waterTargetMl ?? 2500,
  };

  const dayMap = new Map();
  for (const key of dateKeys) {
    dayMap.set(key, {
      dateKey: key,
      label: key.slice(5), // MM-DD
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fibre: 0,
      sugar: 0,
      waterMl: 0,
      caloriesBurned: 0,
      mealsCount: 0,
    });
  }

  for (const meal of meals) {
    const bucket = dayMap.get(meal.localDateKey);
    if (!bucket) continue;
    bucket.calories += Number(meal.totalCalories) || 0;
    bucket.protein += Number(meal.totalProtein) || 0;
    bucket.carbs += Number(meal.totalCarbs) || 0;
    bucket.fat += Number(meal.totalFat) || 0;
    bucket.fibre += Number(meal.totalFibre) || 0;
    bucket.sugar += Number(meal.totalSugar) || 0;
    bucket.mealsCount += 1;
  }

  for (const w of waterLogs) {
    const bucket = dayMap.get(w.localDateKey);
    if (bucket) bucket.waterMl += Number(w.amountMl) || 0;
  }

  for (const act of activityLogs) {
    const bucket = dayMap.get(act.localDateKey);
    if (bucket) bucket.caloriesBurned += Number(act.caloriesBurned) || 0;
  }

  const r1 = (n) => Math.round(n * 10) / 10;
  const dailySeries = Array.from(dayMap.values()).map((d) => ({
    ...d,
    calories: Math.round(d.calories),
    protein: r1(d.protein),
    carbs: r1(d.carbs),
    fat: r1(d.fat),
    fibre: r1(d.fibre),
    sugar: r1(d.sugar),
  }));

  const activeDays = dailySeries.filter((d) => d.mealsCount > 0);
  const activeCount = activeDays.length;

  const sumCalories = activeDays.reduce((s, d) => s + d.calories, 0);
  const sumProtein = activeDays.reduce((s, d) => s + d.protein, 0);
  const sumCarbs = activeDays.reduce((s, d) => s + d.carbs, 0);
  const sumFat = activeDays.reduce((s, d) => s + d.fat, 0);

  const avgCalories = activeCount > 0 ? Math.round(sumCalories / activeCount) : 0;
  const avgProtein = activeCount > 0 ? r1(sumProtein / activeCount) : 0;
  const avgCarbs = activeCount > 0 ? r1(sumCarbs / activeCount) : 0;
  const avgFat = activeCount > 0 ? r1(sumFat / activeCount) : 0;

  // Macro calorie distribution
  const proteinCals = sumProtein * 4;
  const carbsCals = sumCarbs * 4;
  const fatCals = sumFat * 9;
  const totalMacroCals = Math.max(1, proteinCals + carbsCals + fatCals);
  const macroDistribution = [
    {
      name: 'Protein',
      grams: r1(sumProtein),
      percentage: sumProtein + sumCarbs + sumFat > 0 ? Math.round((proteinCals / totalMacroCals) * 100) : 0,
    },
    {
      name: 'Carbs',
      grams: r1(sumCarbs),
      percentage: sumProtein + sumCarbs + sumFat > 0 ? Math.round((carbsCals / totalMacroCals) * 100) : 0,
    },
    {
      name: 'Fat',
      grams: r1(sumFat),
      percentage: sumProtein + sumCarbs + sumFat > 0 ? Math.round((fatCals / totalMacroCals) * 100) : 0,
    },
  ];

  // Goal completion statistics across logged days
  const daysWithinCalorieTarget = activeDays.filter(
    (d) => d.calories <= targets.caloriesTarget * 1.05 && d.calories >= targets.caloriesTarget * 0.75
  ).length;
  const daysMetProteinTarget = activeDays.filter(
    (d) => d.protein >= targets.proteinTargetG * 0.9
  ).length;
  const daysBelowProteinTarget = activeCount - daysMetProteinTarget;

  // Previous period comparison
  const prevMap = new Map();
  for (const m of previousMeals) {
    const cur = prevMap.get(m.localDateKey) || { calories: 0, protein: 0 };
    cur.calories += Number(m.totalCalories) || 0;
    cur.protein += Number(m.totalProtein) || 0;
    prevMap.set(m.localDateKey, cur);
  }
  const prevActiveCount = prevMap.size;
  const prevTotalCals = Array.from(prevMap.values()).reduce((s, d) => s + d.calories, 0);
  const prevTotalProt = Array.from(prevMap.values()).reduce((s, d) => s + d.protein, 0);
  const prevAvgCalories = prevActiveCount > 0 ? Math.round(prevTotalCals / prevActiveCount) : 0;
  const prevAvgProtein = prevActiveCount > 0 ? r1(prevTotalProt / prevActiveCount) : 0;

  // Weight progression sorted ascending
  const weightProgression = [...weightLogs]
    .sort((a, b) => a.localDateKey.localeCompare(b.localDateKey))
    .map((w) => ({
      dateKey: w.localDateKey,
      label: w.localDateKey.slice(5),
      weightKg: w.weightKg,
    }));

  return {
    rangeStart: dateKeys[0],
    rangeEnd: dateKeys[dateKeys.length - 1],
    totalDays: dateKeys.length,
    activeDaysCount: activeCount,
    targets,
    averages: {
      calories: avgCalories,
      protein: avgProtein,
      carbs: avgCarbs,
      fat: avgFat,
    },
    comparison: {
      previousAvgCalories: prevAvgCalories,
      previousAvgProtein: prevAvgProtein,
      previousActiveDaysCount: prevActiveCount,
      caloriesDelta: prevActiveCount > 0 ? avgCalories - prevAvgCalories : 0,
      proteinDelta: prevActiveCount > 0 ? r1(avgProtein - prevAvgProtein) : 0,
    },
    goalStats: {
      daysWithinCalorieTarget,
      daysMetProteinTarget,
      daysBelowProteinTarget,
      consistencyPct: Math.round((activeCount / dateKeys.length) * 100),
    },
    macroDistribution,
    dailySeries,
    weightProgression,
  };
}

/**
 * Fetches database records for the requested range and builds analytics data.
 */
export async function getNutritionAnalytics(userId, { range = '7d', startDate, endDate } = {}) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  const todayKey = toLocalDateKey(new Date(), user.timezone);
  let resolvedStart;
  let resolvedEnd;

  if (range === 'custom' && startDate && endDate) {
    resolvedStart = startDate;
    resolvedEnd = endDate;
  } else {
    const days = range === '30d' ? 30 : 7;
    resolvedEnd = todayKey;
    resolvedStart = shiftKey(todayKey, -(days - 1));
  }

  const dateKeys = buildDateRangeKeys(resolvedStart, resolvedEnd);
  const span = dateKeys.length;
  const prevEnd = shiftKey(resolvedStart, -1);
  const prevStart = shiftKey(resolvedStart, -span);

  const [dailyGoal, meals, previousMeals, weightLogs, waterLogs, activityLogs] =
    await Promise.all([
      DailyGoal.findOne({ userId: user._id }),
      Meal.find({
        userId: user._id,
        localDateKey: { $gte: resolvedStart, $lte: resolvedEnd },
      }).select('localDateKey totalCalories totalProtein totalCarbs totalFat totalFibre totalSugar'),
      Meal.find({
        userId: user._id,
        localDateKey: { $gte: prevStart, $lte: prevEnd },
      }).select('localDateKey totalCalories totalProtein'),
      WeightLog.find({
        userId: user._id,
        localDateKey: { $gte: resolvedStart, $lte: resolvedEnd },
      }).select('localDateKey weightKg'),
      WaterLog.find({
        userId: user._id,
        localDateKey: { $gte: resolvedStart, $lte: resolvedEnd },
      }).select('localDateKey amountMl'),
      ActivityLog.find({
        userId: user._id,
        localDateKey: { $gte: resolvedStart, $lte: resolvedEnd },
      }).select('localDateKey caloriesBurned'),
    ]);

  return buildAnalyticsReportData({
    dateKeys,
    meals,
    previousMeals,
    weightLogs,
    waterLogs,
    activityLogs,
    dailyGoal,
  });
}
