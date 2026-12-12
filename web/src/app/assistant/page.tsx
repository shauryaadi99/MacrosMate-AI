'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bot,
  Loader2,
  Send,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { apiRequest, ApiClientError } from '@/lib/api';
import type { DashboardOverview } from '@/lib/types';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  providerUsed?: string;
  fallbackUsed?: boolean;
  fallbackReason?: string | null;
}

interface MealRecommendation {
  name: string;
  mealType: string;
  description: string;
  estimatedCalories: number;
  estimatedProteinG: number;
  estimatedCarbsG: number;
  estimatedFatG: number;
}

const STARTER_QUESTIONS = [
  'How much protein have I consumed today?',
  'What should I eat for dinner to reach my protein goal?',
  'Analyze my eating habits this week.',
  'Suggest a meal under 500 calories.',
  'Compare my nutrition this week with last week.',
  'Suggest a high-protein vegetarian meal.',
];

export default function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<DashboardOverview | null>(null);
  const [recs, setRecs] = useState<MealRecommendation[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);

  useEffect(() => {
    apiRequest<DashboardOverview>('/nutrition/dashboard')
      .then(setSnapshot)
      .catch(() => {
        // Non-fatal if snapshot fails; assistant still fetches live DB context server-side
      });
  }, []);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    const nextHistory: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(nextHistory);
    if (!textOverride) setInput('');
    setSending(true);
    setError(null);

    try {
      const res = await apiRequest<{
        reply: string;
        providerUsed: string;
        fallbackUsed: boolean;
        fallbackReason?: string | null;
      }>('/ai/assistant', {
        method: 'POST',
        body: {
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        },
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          providerUsed: res.providerUsed,
          fallbackUsed: res.fallbackUsed,
          fallbackReason: res.fallbackReason ?? null,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to reach AI Nutrition Assistant.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleLoadRecommendations = async () => {
    setLoadingRecs(true);
    setError(null);
    try {
      const res = await apiRequest<{ recommendations: MealRecommendation[] }>(
        '/ai/meal-recommendations',
        { method: 'POST' }
      );
      setRecs(res.recommendations);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to generate meal recommendations.'
      );
    } finally {
      setLoadingRecs(false);
    }
  };

  return (
    <AppShell
      title="AI Nutrition Assistant"
      subtitle="Ask questions grounded in your actual meals, targets, and weekly history."
    >
      {error ? (
        <Card className="border-destructive/40 bg-destructive/10">
          <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-destructive">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </span>
            <Link href="/settings">
              <Button variant="outline" size="sm">
                Configure AI Keys
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chat Column */}
        <Card className="lg:col-span-8 flex flex-col min-h-[540px]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-primary" />
              Nutrition Coach Chat
            </CardTitle>
            <CardDescription>
              Uses your real database records with Gemini primary & Groq automatic fallback.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-between gap-4">
            <div className="flex-1 space-y-3 overflow-y-auto max-h-[420px] pr-1">
              {messages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-6 space-y-4">
                  <p className="text-sm font-medium">Try asking your assistant:</p>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_QUESTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="rounded-xl border border-border bg-secondary/40 px-3 py-2 text-left text-xs hover:bg-secondary transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border bg-secondary/40 text-foreground'
                      }`}
                    >
                      <p>{msg.content}</p>
                      {msg.providerUsed ? (
                        <p className="mt-1.5 text-[10px] tracking-wider opacity-75">
                          <span className="uppercase">
                            {msg.providerUsed}
                            {msg.fallbackUsed ? ' (fallback)' : ''}
                          </span>
                          {msg.fallbackReason ? ` — ${msg.fallbackReason}` : ''}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))
              )}

              {sending ? (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-sm text-muted-foreground inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    Analyzing your nutrition data...
                  </div>
                </div>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="flex gap-2 border-t border-border pt-3"
            >
              <Input
                placeholder="Ask about your protein, calories, or dinner ideas..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={sending}
              />
              <Button type="submit" disabled={!input.trim() || sending}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Right Column: Live Context & Meal Recommendations */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Today’s Grounded Context</CardTitle>
              <CardDescription>
                Live database figures visible to the assistant
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Calories</span>
                <span>
                  {snapshot?.consumed.calories ?? 0} / {snapshot?.targets.caloriesTarget ?? 2000}{' '}
                  kcal
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Protein</span>
                <span>
                  {snapshot?.consumed.protein ?? 0} / {snapshot?.targets.proteinTargetG ?? 120} g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Carbs</span>
                <span>
                  {snapshot?.consumed.carbs ?? 0} / {snapshot?.targets.carbsTargetG ?? 230} g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Fat</span>
                <span>
                  {snapshot?.consumed.fat ?? 0} / {snapshot?.targets.fatTargetG ?? 65} g
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">7d Avg Calories</span>
                <span>{snapshot?.weeklyCalorieAverage ?? 0} kcal</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Utensils className="h-4 w-4 text-primary" />
                Smart Meal Ideas
              </CardTitle>
              <CardDescription>
                Generate diet-aware meals tailored to your remaining macros today.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                variant="outline"
                className="w-full"
                onClick={handleLoadRecommendations}
                disabled={loadingRecs}
              >
                {loadingRecs ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-primary" />
                )}
                Suggest Meals for Today
              </Button>

              {recs.length > 0 ? (
                <div className="space-y-2.5">
                  {recs.map((rec, idx) => (
                    <div
                      key={`${rec.name}-${idx}`}
                      className="rounded-xl border border-border bg-secondary/25 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{rec.name}</p>
                        <span className="font-mono text-xs text-primary">
                          {rec.estimatedCalories} kcal
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">{rec.description}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        P {rec.estimatedProteinG}g • C {rec.estimatedCarbsG}g • F{' '}
                        {rec.estimatedFatG}g
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
