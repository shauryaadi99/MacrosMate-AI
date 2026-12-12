import { describe, expect, it } from 'vitest';
import {
  buildAnalyticsReportData,
  buildDateRangeKeys,
} from '../src/services/analytics.service.js';
import {
  analyticsQuerySchema,
  createActivitySchema,
  createWaterSchema,
  createWeightSchema,
} from '../src/validators/tracking.validator.js';

describe('Chapter 6 Unit Tests — Analytics & Tracking Validators', () => {
  it('builds inclusive date key ranges and validates span bounds', () => {
    const keys = buildDateRangeKeys('2026-12-01', '2026-12-03');
    expect(keys).toEqual(['2026-12-01', '2026-12-02', '2026-12-03']);

    expect(() => buildDateRangeKeys('2026-12-05', '2026-12-01')).toThrow();
  });

  it('computes daily series, macro distribution, goal adherence, and period comparisons', () => {
    const report = buildAnalyticsReportData({
      dateKeys: ['2026-12-10', '2026-12-11', '2026-12-12'],
      meals: [
        {
          localDateKey: '2026-12-10',
          totalCalories: 1900,
          totalProtein: 130,
          totalCarbs: 200,
          totalFat: 60,
          totalFibre: 25,
          totalSugar: 30,
        },
        {
          localDateKey: '2026-12-12',
          totalCalories: 2100,
          totalProtein: 110,
          totalCarbs: 240,
          totalFat: 70,
          totalFibre: 30,
          totalSugar: 40,
        },
      ],
      previousMeals: [
        { localDateKey: '2026-12-07', totalCalories: 2200, totalProtein: 100 },
      ],
      weightLogs: [
        { localDateKey: '2026-12-12', weightKg: 74.2 },
        { localDateKey: '2026-12-10', weightKg: 74.8 },
      ],
      waterLogs: [{ localDateKey: '2026-12-12', amountMl: 1500 }],
      activityLogs: [{ localDateKey: '2026-12-12', caloriesBurned: 320 }],
      dailyGoal: {
        caloriesTarget: 2000,
        proteinTargetG: 140,
        carbsTargetG: 220,
        fatTargetG: 65,
        waterTargetMl: 2500,
      },
    });

    expect(report.activeDaysCount).toBe(2);
    expect(report.averages.calories).toBe(2000);
    expect(report.averages.protein).toBe(120);
    expect(report.comparison.caloriesDelta).toBe(-200);
    expect(report.comparison.proteinDelta).toBe(20);
    expect(report.goalStats.consistencyPct).toBe(67);
    expect(report.goalStats.daysMetProteinTarget).toBe(1); // 130 >= 126 (90% of 140)
    expect(report.weightProgression.map((w) => w.weightKg)).toEqual([74.8, 74.2]);
    expect(report.dailySeries[2].waterMl).toBe(1500);
    expect(report.dailySeries[2].caloriesBurned).toBe(320);
  });

  it('validates weight, water, activity, and analytics query schemas', () => {
    expect(createWeightSchema.safeParse({ weightKg: 75.5 }).success).toBe(true);
    expect(createWaterSchema.safeParse({ amountMl: 500 }).success).toBe(true);
    expect(
      createActivitySchema.safeParse({
        activityType: 'running',
        durationMin: 40,
        distanceKm: 6.2,
      }).success
    ).toBe(true);
    expect(
      analyticsQuerySchema.safeParse({
        range: 'custom',
        startDate: '2026-12-01',
        endDate: '2026-12-07',
      }).success
    ).toBe(true);
  });
});
