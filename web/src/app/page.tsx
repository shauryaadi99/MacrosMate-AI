'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Camera,
  CheckCircle2,
  Droplets,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { BrandMark } from '@/components/layout/BrandMark';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ProgressRing } from '@/components/ui/progress-ring';
import { useAuth } from '@/components/providers/AuthContext';

const FEATURES = [
  {
    icon: Camera,
    title: 'AI Food Scanner',
    description:
      'Snap a thali, home-cooked plate, or type what you ate. Multi-item recognition with editable portions.',
  },
  {
    icon: Sparkles,
    title: 'Dual AI Reliability',
    description:
      'Google Gemini leads analysis with automatic Groq fallback and encrypted bring-your-own-key control.',
  },
  {
    icon: Utensils,
    title: 'Timezone-Accurate Diary',
    description:
      'Organize Breakfast, Lunch, Evening Snacks, and Dinner with instant macro totals in your local timezone.',
  },
  {
    icon: BarChart3,
    title: 'Deep Analytics',
    description:
      'Track 7-day, 30-day, and custom date trends across calories, protein, carbs, fat, and body weight.',
  },
  {
    icon: Droplets,
    title: 'Weight, Water & Workouts',
    description:
      'Log hydration, daily weigh-ins, and physical activities without distorting your nutrition targets.',
  },
  {
    icon: Bot,
    title: 'AI Nutrition Assistant',
    description:
      'Ask data-grounded questions about today’s protein gap, weekly consistency, or meal ideas.',
  },
];

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const primaryHref = isAuthenticated
    ? user?.onboardingCompleted
      ? '/dashboard'
      : '/onboarding'
    : '/register';

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandMark />
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {isAuthenticated ? (
              <Link href={primaryHref}>
                <Button size="sm">
                  Open App <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm">
                    Get Started <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-accent px-3.5 py-1 text-xs font-medium text-accent-foreground">
                <ShieldCheck className="h-3.5 w-3.5" />
                Eat smart. Track better. Get stronger.
              </div>

              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl leading-[1.08]">
                Precision nutrition tracking,{' '}
                <span className="text-primary">powered by vision AI.</span>
              </h1>

              <p className="max-w-xl text-base sm:text-lg text-muted-foreground leading-relaxed">
                MacroMate AI turns meal photos and natural descriptions—from protein bowls to
                full Indian thalis—into structured calories, macros, and actionable daily progress.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href={primaryHref}>
                  <Button size="lg">
                    {isAuthenticated ? 'Go to Dashboard' : 'Start Free Today'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                {!isAuthenticated && (
                  <Link href="/login">
                    <Button variant="outline" size="lg">
                      Sign In
                    </Button>
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  Editable AI portions before saving
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  Gemini + Groq automatic fallback
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                  Dark & light mode
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card className="border-border/80 bg-card/90 p-1 shadow-xl">
                <CardContent className="p-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-muted-foreground">
                        Sample Daily Target View
                      </p>
                      <h2 className="text-lg font-semibold mt-0.5">Daily Macro Balance</h2>
                    </div>
                    <span className="rounded-lg bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                      Goal: Lean Cut
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-2xl bg-secondary/50 p-4">
                    <ProgressRing value={1540} max={2100} size={112} strokeWidth={10}>
                      <span className="font-mono text-xl font-bold">1,540</span>
                      <span className="text-[11px] text-muted-foreground">of 2,100 kcal</span>
                    </ProgressRing>
                    <div className="flex-1 space-y-2.5 text-xs">
                      {[
                        { label: 'Protein', val: '118g / 155g', pct: 76 },
                        { label: 'Carbs', val: '162g / 215g', pct: 75 },
                        { label: 'Fat', val: '46g / 65g', pct: 71 },
                      ].map((m) => (
                        <div key={m.label} className="space-y-1">
                          <div className="flex justify-between font-medium">
                            <span>{m.label}</span>
                            <span className="font-mono text-muted-foreground">{m.val}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-secondary">
                            <div
                              className="h-1.5 rounded-full bg-primary"
                              style={{ width: `${m.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/70 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">Lunch • Indian Thali Scan</span>
                      <span className="font-mono text-primary font-semibold">615 kcal</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      2 Whole Wheat Rotis, 1 bowl Yellow Dal, Paneer Sabzi (120g), Steamed Rice
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        <section className="border-t border-border/70 bg-secondary/20 py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Built like a real performance companion
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Every number on your dashboard comes straight from your confirmed meals, hydration,
                weight logs, and personalized nutrition targets.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <Card key={title} className="bg-card/80">
                  <CardContent className="p-5 space-y-3">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-semibold text-base">{title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 py-6 text-center text-xs text-muted-foreground space-y-1">
        <p>MacroMate AI • Eat smart. Track better. Get stronger.</p>
        <p className="text-foreground/80 font-medium">Built with ❤️ by Shaurya</p>
      </footer>
    </div>
  );
}
