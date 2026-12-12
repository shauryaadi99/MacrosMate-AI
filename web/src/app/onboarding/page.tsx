'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import { BrandMark } from '@/components/layout/BrandMark';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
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

export default function OnboardingPage() {
  const router = useRouter();
  const { user, isLoading, isAuthenticated, setAuthState } = useAuth();

  const [name, setName] = useState('');
  const [age, setAge] = useState('25');
  const [heightCm, setHeightCm] = useState('172');
  const [currentWeightKg, setCurrentWeightKg] = useState('72');
  const [targetWeightKg, setTargetWeightKg] = useState('68');
  const [gender, setGender] = useState<Gender>('prefer_not_to_say');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>('weight_loss');
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>('vegetarian');
  const [timezone, setTimezone] = useState('UTC');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [calculatedGoal, setCalculatedGoal] = useState<DailyGoal | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (user) {
      setName(user.name || '');
      if (user.age) setAge(String(user.age));
      if (user.heightCm) setHeightCm(String(user.heightCm));
      if (user.currentWeightKg) setCurrentWeightKg(String(user.currentWeightKg));
      if (user.targetWeightKg) setTargetWeightKg(String(user.targetWeightKg));
      setGender(user.gender || 'prefer_not_to_say');
      setActivityLevel(user.activityLevel || 'moderate');
      setFitnessGoal(user.fitnessGoal || 'maintenance');
      setDietaryPreference(user.dietaryPreference || 'non_vegetarian');
      setTimezone(user.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    }
  }, [isLoading, isAuthenticated, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const data = await apiRequest<{
        user: UserProfile;
        dailyGoal: DailyGoal;
      }>('/users/onboarding', {
        method: 'PUT',
        body: {
          name: name.trim() || undefined,
          age: Number(age),
          heightCm: Number(heightCm),
          currentWeightKg: Number(currentWeightKg),
          targetWeightKg: Number(targetWeightKg),
          gender,
          activityLevel,
          fitnessGoal,
          dietaryPreference,
          timezone,
        },
      });

      setAuthState(data.user, data.dailyGoal);
      setCalculatedGoal(data.dailyGoal);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.errors?.[0]?.message || err.message);
      } else {
        setError('Failed to save onboarding details.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6 max-w-4xl w-full mx-auto">
        <BrandMark />
        <ThemeToggle />
      </header>

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 pb-16 pt-4">
        {calculatedGoal ? (
          <Card className="border-primary/40">
            <CardHeader>
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground mb-2">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <CardTitle className="text-2xl font-bold">
                Your personalized targets are ready
              </CardTitle>
              <CardDescription>
                Calculated from your biometrics and fitness goal. You can customize every number at
                any time in Settings.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Daily Calories', value: `${calculatedGoal.caloriesTarget} kcal` },
                  { label: 'Protein', value: `${calculatedGoal.proteinTargetG} g` },
                  { label: 'Carbs', value: `${calculatedGoal.carbsTargetG} g` },
                  { label: 'Fat', value: `${calculatedGoal.fatTargetG} g` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-border bg-secondary/40 p-3.5"
                  >
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                    <p className="font-mono text-lg font-bold mt-1">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <Button size="lg" onClick={() => router.push('/dashboard')}>
                  Go to Dashboard <ArrowRight className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="lg" onClick={() => router.push('/settings')}>
                  Customize Targets
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-primary mb-1">
                <Sparkles className="h-4 w-4" />
                Personalization Setup
              </div>
              <CardTitle className="text-2xl font-bold">Tell us about your goals</CardTitle>
              <CardDescription>
                We’ll use this to calculate your suggested daily calories, macros, and hydration
                target.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6">
                {error ? (
                  <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                    {error}
                  </div>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="age">Age (years)</Label>
                    <Input
                      id="age"
                      type="number"
                      min={13}
                      max={120}
                      required
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="height">Height (cm)</Label>
                    <Input
                      id="height"
                      type="number"
                      min={50}
                      max={275}
                      step="0.5"
                      required
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="gender">Gender (optional)</Label>
                    <select
                      id="gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="prefer_not_to_say">Prefer not to say</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="currentWeight">Current Weight (kg)</Label>
                    <Input
                      id="currentWeight"
                      type="number"
                      min={20}
                      max={400}
                      step="0.1"
                      required
                      value={currentWeightKg}
                      onChange={(e) => setCurrentWeightKg(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="targetWeight">Target Weight (kg)</Label>
                    <Input
                      id="targetWeight"
                      type="number"
                      min={20}
                      max={400}
                      step="0.1"
                      required
                      value={targetWeightKg}
                      onChange={(e) => setTargetWeightKg(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="fitnessGoal">Fitness Goal</Label>
                    <select
                      id="fitnessGoal"
                      value={fitnessGoal}
                      onChange={(e) => setFitnessGoal(e.target.value as FitnessGoal)}
                      className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="weight_loss">Weight Loss</option>
                      <option value="maintenance">Maintenance</option>
                      <option value="muscle_gain">Muscle Gain</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="activityLevel">Activity Level</Label>
                    <select
                      id="activityLevel"
                      value={activityLevel}
                      onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                      className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="sedentary">Sedentary (desk job)</option>
                      <option value="light">Light (1–3 days/wk)</option>
                      <option value="moderate">Moderate (3–5 days/wk)</option>
                      <option value="active">Active (6–7 days/wk)</option>
                      <option value="very_active">Very Active (athlete/physical)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="dietaryPreference">Dietary Preference</Label>
                    <select
                      id="dietaryPreference"
                      value={dietaryPreference}
                      onChange={(e) => setDietaryPreference(e.target.value as DietaryPreference)}
                      className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Calculating your plan...
                    </>
                  ) : (
                    <>
                      Calculate My Targets
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
