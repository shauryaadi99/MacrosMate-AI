'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Droplets,
  Edit3,
  Loader2,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { ProgressRing } from '@/components/ui/progress-ring';
import { apiRequest, ApiClientError } from '@/lib/api';

interface WeightEntry {
  _id: string;
  weightKg: number;
  localDateKey: string;
  note?: string;
}

interface WaterSummary {
  localDateKey: string;
  totalMl: number;
  waterTargetMl: number;
  logs: Array<{ _id: string; amountMl: number; date: string }>;
  history: Array<{ localDateKey: string; totalMl: number; entries: number }>;
}

interface ActivityEntry {
  _id: string;
  activityType: string;
  title?: string;
  durationMin: number;
  distanceKm?: number | null;
  caloriesBurned: number;
  localDateKey: string;
  notes?: string;
}

export default function FitnessPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Weight
  const [weightLogs, setWeightLogs] = useState<WeightEntry[]>([]);
  const [currentWeight, setCurrentWeight] = useState<number | null>(null);
  const [targetWeight, setTargetWeight] = useState<number | null>(null);
  const [weightInput, setWeightInput] = useState('');
  const [weightNote, setWeightNote] = useState('');
  const [editingWeightId, setEditingWeightId] = useState<string | null>(null);

  // Water
  const [water, setWater] = useState<WaterSummary | null>(null);
  const [customWaterMl, setCustomWaterMl] = useState('350');

  // Activity
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [activityType, setActivityType] = useState('walking');
  const [activityTitle, setActivityTitle] = useState('');
  const [durationMin, setDurationMin] = useState('30');
  const [distanceKm, setDistanceKm] = useState('');
  const [caloriesBurned, setCaloriesBurned] = useState('');
  const [subtractExercise, setSubtractExercise] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [wRes, waterRes, actRes, settingsRes] = await Promise.all([
        apiRequest<{
          logs: WeightEntry[];
          currentWeightKg: number | null;
          targetWeightKg: number | null;
        }>('/weight'),
        apiRequest<WaterSummary>('/water'),
        apiRequest<{ logs: ActivityEntry[] }>('/activities'),
        apiRequest<{ settings: { subtractExerciseCalories: boolean } }>('/settings'),
      ]);

      setWeightLogs(wRes.logs);
      setCurrentWeight(wRes.currentWeightKg);
      setTargetWeight(wRes.targetWeightKg);
      setWater(waterRes);
      setActivities(actRes.logs);
      setSubtractExercise(Boolean(settingsRes.settings?.subtractExerciseCalories));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load fitness logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weightInput) return;
    setBusy('weight');
    try {
      if (editingWeightId) {
        await apiRequest(`/weight/${editingWeightId}`, {
          method: 'PUT',
          body: { weightKg: Number(weightInput), note: weightNote.trim() },
        });
        setEditingWeightId(null);
      } else {
        await apiRequest('/weight', {
          method: 'POST',
          body: { weightKg: Number(weightInput), note: weightNote.trim() },
        });
      }
      setWeightInput('');
      setWeightNote('');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to log weight.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteWeight = async (id: string) => {
    setBusy(`delw-${id}`);
    try {
      await apiRequest(`/weight/${id}`, { method: 'DELETE' });
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleAddWater = async (amountMl: number) => {
    setBusy('water');
    try {
      await apiRequest('/water', { method: 'POST', body: { amountMl } });
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to log water.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteWater = async (id: string) => {
    setBusy(`delwater-${id}`);
    try {
      await apiRequest(`/water/${id}`, { method: 'DELETE' });
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('activity');
    try {
      await apiRequest('/activities', {
        method: 'POST',
        body: {
          activityType,
          title: activityTitle.trim(),
          durationMin: Number(durationMin),
          distanceKm: distanceKm ? Number(distanceKm) : null,
          caloriesBurned: caloriesBurned ? Number(caloriesBurned) : 0,
        },
      });
      setActivityTitle('');
      setDistanceKm('');
      setCaloriesBurned('');
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to log activity.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteActivity = async (id: string) => {
    setBusy(`delact-${id}`);
    try {
      await apiRequest(`/activities/${id}`, { method: 'DELETE' });
      await loadAll();
    } finally {
      setBusy(null);
    }
  };

  const toggleExerciseSetting = async (checked: boolean) => {
    setSubtractExercise(checked);
    await apiRequest('/settings', {
      method: 'PUT',
      body: { subtractExerciseCalories: checked },
    });
  };

  return (
    <AppShell
      title="Fitness Tracking"
      subtitle="Log daily weigh-ins, hydration intake, and workouts."
    >
      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      {loading && !water ? (
        <Card>
          <CardContent className="p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            Loading trackers...
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Water Tracker */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Droplets className="h-4 w-4 text-primary" />
                Water Tracker
              </CardTitle>
              <CardDescription>
                Daily hydration progress for {water?.localDateKey}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex items-center gap-5">
                <ProgressRing
                  value={water?.totalMl ?? 0}
                  max={water?.waterTargetMl ?? 2500}
                  size={120}
                  strokeWidth={10}
                >
                  <span className="font-mono text-lg font-bold">{water?.totalMl ?? 0}</span>
                  <span className="text-[10px] text-muted-foreground">
                    / {water?.waterTargetMl ?? 2500} ml
                  </span>
                </ProgressRing>

                <div className="flex-1 space-y-2">
                  <p className="text-xs text-muted-foreground">Quick Add</p>
                  <div className="flex flex-wrap gap-2">
                    {[250, 500, 750].map((ml) => (
                      <Button
                        key={ml}
                        size="sm"
                        variant="outline"
                        disabled={busy === 'water'}
                        onClick={() => handleAddWater(ml)}
                      >
                        +{ml} ml
                      </Button>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Input
                      type="number"
                      min={10}
                      max={5000}
                      value={customWaterMl}
                      onChange={(e) => setCustomWaterMl(e.target.value)}
                      className="h-9 font-mono text-xs"
                    />
                    <Button
                      size="sm"
                      disabled={busy === 'water'}
                      onClick={() => handleAddWater(Number(customWaterMl) || 250)}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>

              {water && water.logs.length > 0 ? (
                <div className="space-y-1.5 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground">Today’s Entries</p>
                  {water.logs.map((l) => (
                    <div
                      key={l._id}
                      className="flex items-center justify-between text-xs rounded-lg bg-secondary/40 px-3 py-1.5"
                    >
                      <span className="font-mono font-semibold">{l.amountMl} ml</span>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">
                          {new Date(l.date).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteWater(l._id)}
                          className="text-destructive hover:opacity-80"
                          aria-label="Delete water entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Weight Tracker */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-primary" />
                    Weight Tracker
                  </CardTitle>
                  <CardDescription>
                    Current: {currentWeight != null ? `${currentWeight} kg` : '—'} • Target:{' '}
                    {targetWeight != null ? `${targetWeight} kg` : '—'}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSaveWeight} className="grid gap-2.5 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <Input
                    type="number"
                    step="0.1"
                    min="20"
                    max="400"
                    required
                    placeholder="Weight (kg)"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-5">
                  <Input
                    placeholder="Optional note (e.g. morning)"
                    value={weightNote}
                    onChange={(e) => setWeightNote(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-3 flex gap-1.5">
                  <Button type="submit" className="w-full" disabled={busy === 'weight'}>
                    {editingWeightId ? 'Update' : 'Log'}
                  </Button>
                </div>
              </form>

              <div className="max-h-60 overflow-y-auto divide-y divide-border">
                {weightLogs.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4">
                    No weight entries logged yet.
                  </p>
                ) : (
                  weightLogs.map((w) => (
                    <div
                      key={w._id}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <div>
                        <span className="font-mono font-bold">{w.weightKg} kg</span>
                        <span className="text-xs text-muted-foreground ml-2">
                          {w.localDateKey}
                        </span>
                        {w.note ? (
                          <span className="text-xs text-muted-foreground ml-2">• {w.note}</span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingWeightId(w._id);
                            setWeightInput(String(w.weightKg));
                            setWeightNote(w.note || '');
                          }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => handleDeleteWeight(w._id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Activity Tracker */}
          <Card className="lg:col-span-12">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  Activity & Workouts
                </CardTitle>
                <CardDescription>
                  Log walking, running, cycling, gym sessions, and other physical activities.
                </CardDescription>
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={subtractExercise}
                  onChange={(e) => toggleExerciseSetting(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Allow exercise calories to adjust daily food calorie budget</span>
              </label>
            </CardHeader>

            <CardContent className="space-y-5">
              <form onSubmit={handleAddActivity} className="grid gap-3 sm:grid-cols-6">
                <div className="space-y-1">
                  <Label className="text-xs">Type</Label>
                  <select
                    value={activityType}
                    onChange={(e) => setActivityType(e.target.value)}
                    className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm"
                  >
                    <option value="walking">Walking</option>
                    <option value="running">Running</option>
                    <option value="cycling">Cycling</option>
                    <option value="gym">Gym Workout</option>
                    <option value="yoga">Yoga</option>
                    <option value="swimming">Swimming</option>
                    <option value="sports">Sports</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Title (optional)</Label>
                  <Input
                    placeholder="e.g. Evening 5K"
                    value={activityTitle}
                    onChange={(e) => setActivityTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Duration (min)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={1440}
                    required
                    value={durationMin}
                    onChange={(e) => setDurationMin(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Distance (km)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    min={0}
                    placeholder="Optional"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Calories Burned</Label>
                  <Input
                    type="number"
                    min={0}
                    placeholder="Optional"
                    value={caloriesBurned}
                    onChange={(e) => setCaloriesBurned(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full" disabled={busy === 'activity'}>
                    <Plus className="h-4 w-4" />
                    Log Workout
                  </Button>
                </div>
              </form>

              <div className="divide-y divide-border">
                {activities.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-3">
                    No workouts logged yet.
                  </p>
                ) : (
                  activities.map((a) => (
                    <div
                      key={a._id}
                      className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-semibold capitalize">{a.activityType}</span>
                        {a.title ? <span className="ml-2 text-muted-foreground">• {a.title}</span> : null}
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">
                          {a.localDateKey} • {a.durationMin} min
                          {a.distanceKm != null ? ` • ${a.distanceKm} km` : ''}
                          {a.caloriesBurned > 0 ? ` • ${a.caloriesBurned} kcal burned` : ''}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive"
                        onClick={() => handleDeleteActivity(a._id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
