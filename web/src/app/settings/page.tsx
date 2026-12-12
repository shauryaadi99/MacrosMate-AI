'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, Save } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { AiProvidersPanel } from '@/components/settings/AiProvidersPanel';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { useAuth } from '@/components/providers/AuthContext';
import { apiRequest, ApiClientError } from '@/lib/api';
import type {
  ActivityLevel,
  DailyGoal,
  DietaryPreference,
  FitnessGoal,
  Gender,
  UserProfile,
} from '@/lib/types';

export default function SettingsPage() {
  const { user, dailyGoal, setAuthState } = useAuth();

  // Profile state
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [currentWeightKg, setCurrentWeightKg] = useState('');
  const [targetWeightKg, setTargetWeightKg] = useState('');
  const [gender, setGender] = useState<Gender>('prefer_not_to_say');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>('maintenance');
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>('non_vegetarian');
  const [timezone, setTimezone] = useState('UTC');
  const [recalculateTargets, setRecalculateTargets] = useState(false);

  // Manual targets state
  const [caloriesTarget, setCaloriesTarget] = useState('2000');
  const [proteinTargetG, setProteinTargetG] = useState('120');
  const [carbsTargetG, setCarbsTargetG] = useState('230');
  const [fatTargetG, setFatTargetG] = useState('65');
  const [waterTargetMl, setWaterTargetMl] = useState('2500');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingGoals, setSavingGoals] = useState(false);
  const [savingReminders, setSavingReminders] = useState(false);
  const [remindersEnabled, setRemindersEnabled] = useState(false);
  const [breakfastTime, setBreakfastTime] = useState('08:30');
  const [lunchTime, setLunchTime] = useState('13:00');
  const [dinnerTime, setDinnerTime] = useState('20:00');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<{
      settings: {
        mealReminders?: {
          enabled?: boolean;
          breakfastTime?: string;
          lunchTime?: string;
          dinnerTime?: string;
        };
      };
    }>('/settings')
      .then((res) => {
        if (res.settings?.mealReminders) {
          setRemindersEnabled(Boolean(res.settings.mealReminders.enabled));
          if (res.settings.mealReminders.breakfastTime) {
            setBreakfastTime(res.settings.mealReminders.breakfastTime);
          }
          if (res.settings.mealReminders.lunchTime) {
            setLunchTime(res.settings.mealReminders.lunchTime);
          }
          if (res.settings.mealReminders.dinnerTime) {
            setDinnerTime(res.settings.mealReminders.dinnerTime);
          }
        }
      })
      .catch(() => {
        // Non-blocking
      });
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setAge(user.age ? String(user.age) : '');
      setHeightCm(user.heightCm ? String(user.heightCm) : '');
      setCurrentWeightKg(user.currentWeightKg ? String(user.currentWeightKg) : '');
      setTargetWeightKg(user.targetWeightKg ? String(user.targetWeightKg) : '');
      setGender(user.gender);
      setActivityLevel(user.activityLevel);
      setFitnessGoal(user.fitnessGoal);
      setDietaryPreference(user.dietaryPreference);
      setTimezone(user.timezone || 'UTC');
    }
    if (dailyGoal) {
      setCaloriesTarget(String(dailyGoal.caloriesTarget));
      setProteinTargetG(String(dailyGoal.proteinTargetG));
      setCarbsTargetG(String(dailyGoal.carbsTargetG));
      setFatTargetG(String(dailyGoal.fatTargetG));
      setWaterTargetMl(String(dailyGoal.waterTargetMl));
    }
  }, [user, dailyGoal]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    setError(null);

    try {
      const data = await apiRequest<{ user: UserProfile; dailyGoal: DailyGoal | null }>(
        '/users/profile',
        {
          method: 'PUT',
          body: {
            name: name.trim(),
            age: age ? Number(age) : undefined,
            heightCm: heightCm ? Number(heightCm) : undefined,
            currentWeightKg: currentWeightKg ? Number(currentWeightKg) : undefined,
            targetWeightKg: targetWeightKg ? Number(targetWeightKg) : undefined,
            gender,
            activityLevel,
            fitnessGoal,
            dietaryPreference,
            timezone,
            recalculateTargets,
          },
        }
      );
      setAuthState(data.user, data.dailyGoal);
      setFeedback(
        recalculateTargets
          ? 'Profile saved and daily macro targets recalculated.'
          : 'Profile updated successfully.'
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGoals(true);
    setFeedback(null);
    setError(null);

    try {
      const data = await apiRequest<{ dailyGoal: DailyGoal }>('/users/goals', {
        method: 'PUT',
        body: {
          caloriesTarget: Number(caloriesTarget),
          proteinTargetG: Number(proteinTargetG),
          carbsTargetG: Number(carbsTargetG),
          fatTargetG: Number(fatTargetG),
          waterTargetMl: Number(waterTargetMl),
        },
      });
      if (user) {
        setAuthState(user, data.dailyGoal);
      }
      setFeedback('Custom calorie and macro targets saved.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update targets.');
    } finally {
      setSavingGoals(false);
    }
  };

  const handleSaveReminders = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingReminders(true);
    setFeedback(null);
    setError(null);
    try {
      await apiRequest('/settings', {
        method: 'PUT',
        body: {
          mealReminders: {
            enabled: remindersEnabled,
            breakfastTime,
            lunchTime,
            dinnerTime,
          },
        },
      });
      setFeedback('Meal reminder preferences saved.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save reminders.');
    } finally {
      setSavingReminders(false);
    }
  };

  return (
    <AppShell
      title="Settings & Targets"
      subtitle="Manage your profile, custom nutrition goals, and display theme."
    >
      {feedback ? (
        <div className="flex items-center gap-2 rounded-xl border border-primary/40 bg-accent px-4 py-3 text-sm text-accent-foreground">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Personal Profile & Fitness Goals</CardTitle>
            <CardDescription>
              Update your biometrics, dietary preferences, or local timezone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">Name</Label>
                  <Input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-tz">Timezone (IANA)</Label>
                  <Input
                    id="prof-tz"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-age">Age</Label>
                  <Input
                    id="prof-age"
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-height">Height (cm)</Label>
                  <Input
                    id="prof-height"
                    type="number"
                    step="0.5"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-cw">Current Weight (kg)</Label>
                  <Input
                    id="prof-cw"
                    type="number"
                    step="0.1"
                    value={currentWeightKg}
                    onChange={(e) => setCurrentWeightKg(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-tw">Target Weight (kg)</Label>
                  <Input
                    id="prof-tw"
                    type="number"
                    step="0.1"
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-goal">Fitness Goal</Label>
                  <select
                    id="prof-goal"
                    value={fitnessGoal}
                    onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)}
                    className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm"
                  >
                    <option value="weight_loss">Weight Loss</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="muscle_gain">Muscle Gain</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-act">Activity Level</Label>
                  <select
                    id="prof-act"
                    value={activityLevel}
                    onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                    className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm"
                  >
                    <option value="sedentary">Sedentary</option>
                    <option value="light">Light</option>
                    <option value="moderate">Moderate</option>
                    <option value="active">Active</option>
                    <option value="very_active">Very Active</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-diet">Diet</Label>
                  <select
                    id="prof-diet"
                    value={dietaryPreference}
                    onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)}
                    className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm"
                  >
                    <option value="vegetarian">Vegetarian</option>
                    <option value="non_vegetarian">Non-Vegetarian</option>
                    <option value="eggetarian">Eggetarian</option>
                    <option value="vegan">Vegan</option>
                    <option value="pescatarian">Pescatarian</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={recalculateTargets}
                  onChange={(e) => setRecalculateTargets(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>Recalculate suggested calorie & macro targets from updated profile</span>
              </label>

              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : recalculateTargets ? (
                  <RefreshCw className="h-4 w-4" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Custom Daily Macro Targets</CardTitle>
              <CardDescription>
                Override auto-calculated targets with your exact daily goals.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveGoals} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="goal-cal">Calories (kcal)</Label>
                    <Input
                      id="goal-cal"
                      type="number"
                      min={800}
                      max={10000}
                      value={caloriesTarget}
                      onChange={(e) => setCaloriesTarget(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="goal-water">Water (ml)</Label>
                    <Input
                      id="goal-water"
                      type="number"
                      min={500}
                      max={10000}
                      step={50}
                      value={waterTargetMl}
                      onChange={(e) => setWaterTargetMl(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="goal-p">Protein (g)</Label>
                    <Input
                      id="goal-p"
                      type="number"
                      min={10}
                      max={600}
                      value={proteinTargetG}
                      onChange={(e) => setProteinTargetG(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="goal-c">Carbs (g)</Label>
                    <Input
                      id="goal-c"
                      type="number"
                      min={10}
                      max={1200}
                      value={carbsTargetG}
                      onChange={(e) => setCarbsTargetG(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <Label htmlFor="goal-f">Fat (g)</Label>
                    <Input
                      id="goal-f"
                      type="number"
                      min={10}
                      max={400}
                      value={fatTargetG}
                      onChange={(e) => setFatTargetG(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={savingGoals}>
                  {savingGoals ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Custom Targets
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Meal Reminders</CardTitle>
              <CardDescription>
                Configure preferred meal reminder times stored with your profile.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveReminders} className="space-y-3">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remindersEnabled}
                    onChange={(e) => setRemindersEnabled(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Enable daily meal reminders</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-[11px]">Breakfast</Label>
                    <Input
                      type="time"
                      value={breakfastTime}
                      onChange={(e) => setBreakfastTime(e.target.value)}
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Lunch</Label>
                    <Input
                      type="time"
                      value={lunchTime}
                      onChange={(e) => setLunchTime(e.target.value)}
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Dinner</Label>
                    <Input
                      type="time"
                      value={dinnerTime}
                      onChange={(e) => setDinnerTime(e.target.value)}
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                </div>
                <Button type="submit" size="sm" variant="outline" disabled={savingReminders}>
                  {savingReminders ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  Save Reminders
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Switch between charcoal dark mode and crisp light mode.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <span className="text-sm font-medium">Theme Mode</span>
              <ThemeToggle />
            </CardContent>
          </Card>
        </div>
      </div>

      <AiProvidersPanel />
    </AppShell>
  );
}
