'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar, Download, Loader2, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { apiRequest, ApiClientError } from '@/lib/api';

interface AnalyticsData {
  rangeStart: string;
  rangeEnd: string;
  totalDays: number;
  activeDaysCount: number;
  targets: {
    caloriesTarget: number;
    proteinTargetG: number;
    carbsTargetG: number;
    fatTargetG: number;
    waterTargetMl: number;
  };
  averages: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  comparison: {
    previousAvgCalories: number;
    previousAvgProtein: number;
    previousActiveDaysCount: number;
    caloriesDelta: number;
    proteinDelta: number;
  };
  goalStats: {
    daysWithinCalorieTarget: number;
    daysMetProteinTarget: number;
    daysBelowProteinTarget: number;
    consistencyPct: number;
  };
  macroDistribution: Array<{ name: string; grams: number; percentage: number }>;
  dailySeries: Array<{
    dateKey: string;
    label: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre?: number;
    sugar?: number;
    waterMl: number;
    caloriesBurned?: number;
  }>;
  weightProgression: Array<{ dateKey: string; label: string; weightKg: number }>;
}

const MACRO_COLORS = ['#84cc16', '#10b981', '#f59e0b'];

export default function AnalyticsPage() {
  const [range, setRange] = useState<'7d' | '30d' | 'custom'>('7d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [weeklyReport, setWeeklyReport] = useState<{
    report: string;
    providerUsed: string;
    fallbackUsed: boolean;
  } | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);

  const loadAnalytics = useCallback(
    async (nextRange = range, customStart = startDate, customEnd = endDate) => {
      setLoading(true);
      setError(null);
      try {
        let query = `?range=${nextRange}`;
        if (nextRange === 'custom' && customStart && customEnd) {
          query += `&startDate=${encodeURIComponent(customStart)}&endDate=${encodeURIComponent(
            customEnd
          )}`;
        }
        const res = await apiRequest<AnalyticsData>(`/analytics${query}`);
        setData(res);
        if (!customStart) setStartDate(res.rangeStart);
        if (!customEnd) setEndDate(res.rangeEnd);
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : 'Unable to load analytics.');
      } finally {
        setLoading(false);
      }
    },
    [range, startDate, endDate]
  );

  useEffect(() => {
    loadAnalytics('7d');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const switchRange = (next: '7d' | '30d' | 'custom') => {
    setRange(next);
    if (next !== 'custom') {
      loadAnalytics(next);
    }
  };

  const handleGenerateWeeklyReport = async () => {
    setGeneratingReport(true);
    setError(null);
    try {
      const res = await apiRequest<{
        report: string;
        providerUsed: string;
        fallbackUsed: boolean;
      }>('/analytics/weekly-report', { method: 'POST' });
      setWeeklyReport(res);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to generate AI weekly report.'
      );
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const header = 'date,calories,protein_g,carbs_g,fat_g,fibre_g,sugar_g,water_ml,calories_burned';
    const rows = data.dailySeries.map(
      (d) =>
        `${d.dateKey},${d.calories},${d.protein},${d.carbs},${d.fat},${d.fibre ?? 0},${
          d.sugar ?? 0
        },${d.waterMl},${(d as unknown as { caloriesBurned?: number }).caloriesBurned ?? 0}`
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `macromate-report-${data.rangeStart}-to-${data.rangeEnd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Nutrition Analytics"
      subtitle="Calorie, macronutrient, and weight trends computed from your logged history."
      action={
        <div className="flex flex-wrap items-center gap-2">
          {(['7d', '30d', 'custom'] as const).map((r) => (
            <Button
              key={r}
              variant={range === r ? 'default' : 'outline'}
              size="sm"
              onClick={() => switchRange(r)}
            >
              {r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : 'Custom'}
            </Button>
          ))}
          {data ? (
            <Button variant="outline" size="sm" onClick={handleExportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          ) : null}
        </div>
      }
    >
      {range === 'custom' ? (
        <Card>
          <CardContent className="p-4 flex flex-wrap items-center gap-3">
            <Calendar className="h-4 w-4 text-primary" />
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-40 font-mono text-xs"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-40 font-mono text-xs"
            />
            <Button
              size="sm"
              disabled={!startDate || !endDate || loading}
              onClick={() => loadAnalytics('custom', startDate, endDate)}
            >
              Apply Range
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {loading && !data ? (
        <Card>
          <CardContent className="p-12 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            Loading charts...
          </CardContent>
        </Card>
      ) : data ? (
        <>
          {/* KPI & Comparison Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5">
                <p className="text-xs text-muted-foreground">Avg Daily Calories</p>
                <p className="font-mono text-2xl font-bold mt-1">{data.averages.calories} kcal</p>
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  {data.comparison.caloriesDelta >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                  {data.comparison.previousActiveDaysCount > 0
                    ? `${data.comparison.caloriesDelta >= 0 ? '+' : ''}${
                        data.comparison.caloriesDelta
                      } vs prev period`
                    : 'No prior period logs'}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs text-muted-foreground">Avg Daily Protein</p>
                <p className="font-mono text-2xl font-bold mt-1">{data.averages.protein} g</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Target: {data.targets.proteinTargetG} g/day
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs text-muted-foreground">Logging Consistency</p>
                <p className="font-mono text-2xl font-bold mt-1">
                  {data.goalStats.consistencyPct}%
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {data.activeDaysCount} of {data.totalDays} days logged
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <p className="text-xs text-muted-foreground">Goal Adherence</p>
                <p className="font-mono text-2xl font-bold mt-1">
                  {data.goalStats.daysMetProteinTarget} days
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Met ≥90% protein target ({data.goalStats.daysWithinCalorieTarget} on-target kcal)
                </p>
              </CardContent>
            </Card>
          </div>

          {/* AI Weekly Nutrition Report */}
          <Card className="border-primary/30">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  AI Weekly Nutrition Report
                </CardTitle>
                <CardDescription>
                  Personalized 7-day summary generated strictly from your database metrics.
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={handleGenerateWeeklyReport}
                disabled={generatingReport}
              >
                {generatingReport ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    {weeklyReport ? 'Refresh Report' : 'Generate Weekly Report'}
                  </>
                )}
              </Button>
            </CardHeader>
            {weeklyReport ? (
              <CardContent className="space-y-2">
                <p className="text-sm leading-relaxed text-foreground">{weeklyReport.report}</p>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Generated by {weeklyReport.providerUsed}
                  {weeklyReport.fallbackUsed ? ' (fallback)' : ''}
                </p>
              </CardContent>
            ) : null}
          </Card>

          {/* Charts Grid */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader>
                <CardTitle>Daily Calorie Consumption</CardTitle>
                <CardDescription>
                  {data.rangeStart} to {data.rangeEnd} • Dashed line shows {data.targets.caloriesTarget} kcal target
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <ReferenceLine
                      y={data.targets.caloriesTarget}
                      stroke="#84cc16"
                      strokeDasharray="4 4"
                    />
                    <Bar dataKey="calories" name="Calories (kcal)" fill="#84cc16" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle>Macro Distribution</CardTitle>
                <CardDescription>Calorie share across Protein, Carbs & Fat</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.macroDistribution}
                      dataKey="percentage"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={4}
                    >
                      {data.macroDistribution.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={MACRO_COLORS[index % MACRO_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number, _name, props) => [
                        `${val}% (${props?.payload?.grams ?? 0}g total)`,
                        props?.payload?.name || '',
                      ]}
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Legend verticalAlign="bottom" height={28} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Protein Intake Trend</CardTitle>
                <CardDescription>
                  Target: {data.targets.proteinTargetG} g/day
                </CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <ReferenceLine
                      y={data.targets.proteinTargetG}
                      stroke="#84cc16"
                      strokeDasharray="4 4"
                    />
                    <Line
                      type="monotone"
                      dataKey="protein"
                      name="Protein (g)"
                      stroke="#84cc16"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <CardTitle>Carbohydrate & Fat Trends</CardTitle>
                <CardDescription>Daily grams logged over selected period</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '0.75rem',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="carbs"
                      name="Carbs (g)"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="fat"
                      name="Fat (g)"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-12">
              <CardHeader>
                <CardTitle>Weight Progression</CardTitle>
                <CardDescription>Recorded body weight entries in this period</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                {data.weightProgression.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
                    No weight entries logged in this date range. Log weigh-ins under Fitness Tracking.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.weightProgression}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '0.75rem',
                          fontSize: '12px',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="weightKg"
                        name="Weight (kg)"
                        stroke="#84cc16"
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </AppShell>
  );
}
