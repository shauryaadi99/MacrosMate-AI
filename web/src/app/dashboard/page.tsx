'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Camera,
  Droplets,
  Flame,
  RefreshCw,
  Scale,
  Target,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ProgressRing } from '@/components/ui/progress-ring';
import { useAuth } from '@/components/providers/AuthContext';
import { apiRequest, ApiClientError } from '@/lib/api';
import type { DashboardOverview } from '@/lib/types';

function MacroBar({
  label,
  consumed,
  target,
  unit = 'g',
  accentClass = 'bg-primary',
}: {
  label: string;
  consumed: number;
  target: number;
  unit?: string;
  accentClass?: string;
}) {
  const pct = Math.min(100, Math.round((consumed / Math.max(1, target)) * 100));
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="font-mono text-xs text-muted-foreground">
          <strong className="text-foreground">{consumed}</strong> / {target} {unit} ({pct}%)
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={`h-full rounded-full transition-all duration-500 ${accentClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<DashboardOverview>('/nutrition/dashboard');
      setOverview(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to load dashboard data from the backend API.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <AppShell
      title={`Welcome, ${user?.name?.split(' ')[0] || 'Athlete'}`}
      subtitle={
        overview
          ? `Daily nutrition snapshot for ${overview.localDateKey} (${overview.timezone})`
          : 'Your live nutrition, macro, and fitness overview'
      }
      action={
        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={loadDashboard} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Link href="/scanner">
            <Button size="lg" className="shadow-md">
              <Camera className="h-4 w-4" />
              AI Food Scanner
            </Button>
          </Link>
        </div>
      }
    >
      {error ? (
        <Card className="border-destructive/40 bg-destructive/10">
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button variant="outline" size="sm" onClick={loadDashboard}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* Top Hero Overview */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Daily Calorie Budget</CardTitle>
            <CardDescription>Consumed vs. personalized daily target</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row items-center gap-6 pt-2">
            <ProgressRing
              value={overview?.consumed.calories ?? 0}
              max={overview?.targets.caloriesTarget ?? 2000}
              size={148}
              strokeWidth={12}
            >
              <span className="font-mono text-2xl font-bold">
                {overview?.consumed.calories ?? 0}
              </span>
              <span className="text-xs text-muted-foreground">
                of {overview?.targets.caloriesTarget ?? 2000} kcal
              </span>
            </ProgressRing>

            <div className="flex-1 w-full space-y-3">
              <div className="rounded-xl bg-secondary/60 p-3 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Remaining</span>
                <span className="font-mono text-base font-bold text-primary">
                  {overview?.remainingCalories ?? 0} kcal
                </span>
              </div>
              <div className="rounded-xl bg-secondary/60 p-3 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Goal Completion</span>
                <span className="font-mono text-base font-bold">
                  {overview?.goalCompletionPct ?? 0}%
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Macronutrient Progress</CardTitle>
            <CardDescription>
              Calculated from confirmed meals in your food diary
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
            <MacroBar
              label="Protein"
              consumed={overview?.consumed.protein ?? 0}
              target={overview?.targets.proteinTargetG ?? 120}
              accentClass="bg-primary"
            />
            <MacroBar
              label="Carbohydrates"
              consumed={overview?.consumed.carbs ?? 0}
              target={overview?.targets.carbsTargetG ?? 230}
              accentClass="bg-emerald-500"
            />
            <MacroBar
              label="Fat"
              consumed={overview?.consumed.fat ?? 0}
              target={overview?.targets.fatTargetG ?? 65}
              accentClass="bg-amber-400"
            />
          </CardContent>
        </Card>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Water Intake</p>
              <p className="font-mono text-xl font-bold mt-1">
                {overview?.waterIntakeMl ?? 0} ml
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Target: {overview?.targets.waterTargetMl ?? 2500} ml
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
              <Droplets className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Current Weight</p>
              <p className="font-mono text-xl font-bold mt-1">
                {overview?.currentWeightKg != null ? `${overview.currentWeightKg} kg` : '—'}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Target:{' '}
                {overview?.targetWeightKg != null ? `${overview.targetWeightKg} kg` : '—'}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
              <Scale className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Weekly Avg Calories</p>
              <p className="font-mono text-xl font-bold mt-1">
                {overview?.weeklyCalorieAverage ?? 0} kcal
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Last 7 active days</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Tracking Streak</p>
              <p className="font-mono text-xl font-bold mt-1">
                {overview?.trackingStreak ?? 0} days
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">Consecutive logged days</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">
              <Flame className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Today's Meals */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Today’s Meals</CardTitle>
            <CardDescription>Confirmed entries logged for {overview?.localDateKey || 'today'}</CardDescription>
          </div>
          <Link href="/diary">
            <Button variant="outline" size="sm">
              Open Food Diary
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {overview?.todayMeals && overview.todayMeals.length > 0 ? (
            <div className="divide-y divide-border">
              {overview.todayMeals.map((meal) => (
                <div
                  key={meal._id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                        {meal.mealType.replace('_', ' ')}
                      </span>
                      {meal.title ? (
                        <span className="text-sm font-medium">{meal.title}</span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {meal.foodItems.map((f) => `${f.name} (${f.quantity} ${f.unit})`).join(', ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 font-mono text-xs">
                    <span className="font-bold text-foreground">{meal.totalCalories} kcal</span>
                    <span className="text-muted-foreground">P {meal.totalProtein}g</span>
                    <span className="text-muted-foreground">C {meal.totalCarbs}g</span>
                    <span className="text-muted-foreground">F {meal.totalFat}g</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border py-10 px-4 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
                <Utensils className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">No meals logged yet today</p>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Scan a food photo or describe your meal with AI Food Scanner to start filling
                  your daily calorie and macro rings.
                </p>
              </div>
              <div className="flex justify-center gap-2.5 pt-1">
                <Link href="/scanner">
                  <Button size="sm">
                    <Camera className="h-4 w-4" />
                    Scan Your First Meal
                  </Button>
                </Link>
                <Link href="/settings">
                  <Button variant="outline" size="sm">
                    <Target className="h-4 w-4" />
                    Adjust Targets
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </AppShell>
  );
}
