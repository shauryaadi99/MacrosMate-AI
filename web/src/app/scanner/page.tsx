'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  HelpCircle,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { apiRequest, ApiClientError } from '@/lib/api';
import { compressImageFile } from '@/lib/imageUtils';
import type { FoodItem, MealRecord } from '@/lib/types';

type MealType = MealRecord['mealType'];

interface AnalysisResponse {
  mealTitle: string;
  suggestedMealType: MealType;
  items: FoodItem[];
  totals: {
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
    totalFibre: number;
    totalSugar: number;
  };
  needsClarification: boolean;
  clarificationQuestions: string[];
  disclaimer: string;
  aiMeta: {
    providerUsed: 'gemini' | 'groq';
    modelUsed: string | null;
    fallbackUsed: boolean;
    attemptedProviders: string[];
  };
}

const QUICK_PROMPTS = [
  'Two rotis, one bowl of yellow dal, paneer sabzi, and steamed rice',
  '1 plate masala dosa with sambar and coconut chutney',
  '1 bowl poha with peanuts, sev, and a cup of masala chai',
  '2 boiled eggs, 2 slices whole wheat toast, and black coffee',
];

export default function ScannerPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Input state (always preserved if analysis fails)
  const [description, setDescription] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  // Analysis & confirmation state
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);

  // Editable confirmed meal fields
  const [mealTitle, setMealTitle] = useState('');
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [items, setItems] = useState<FoodItem[]>([]);
  const [notes, setNotes] = useState('');
  const [clarificationText, setClarificationText] = useState('');

  const totals = useMemo(() => {
    const sum = items.reduce(
      (acc, item) => {
        acc.calories += Number(item.calories) || 0;
        acc.protein += Number(item.protein) || 0;
        acc.carbs += Number(item.carbs) || 0;
        acc.fat += Number(item.fat) || 0;
        acc.fibre += Number(item.fibre) || 0;
        acc.sugar += Number(item.sugar) || 0;
        return acc;
      },
      { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0 }
    );
    const r1 = (n: number) => Math.round(n * 10) / 10;
    return {
      calories: Math.round(sum.calories),
      protein: r1(sum.protein),
      carbs: r1(sum.carbs),
      fat: r1(sum.fat),
      fibre: r1(sum.fibre),
      sugar: r1(sum.sugar),
    };
  }, [items]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setError('Camera access was denied or unavailable. You can still upload a photo below.');
    }
  };

  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
    );
    stopCamera();
    if (blob) {
      const { dataUrl } = await compressImageFile(blob);
      setImageDataUrl(dataUrl);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const { dataUrl } = await compressImageFile(file);
      setImageDataUrl(dataUrl);
    } catch {
      setError('Could not process that image file. Try a JPEG or PNG image.');
    }
  };

  const runAnalysis = async (extraClarification = '') => {
    if (!description.trim() && !imageDataUrl) {
      setError('Please capture/upload a food photo or enter a description first.');
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const res = await apiRequest<AnalysisResponse>('/ai/analyze-food', {
        method: 'POST',
        body: {
          description: description.trim(),
          imageBase64: imageDataUrl || '',
          imageMimeType: 'image/jpeg',
          clarification: extraClarification.trim(),
        },
      });

      setAnalysis(res);
      setMealTitle(res.mealTitle);
      setMealType(res.suggestedMealType);
      setItems(res.items);
      setClarificationText('');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'AI analysis failed. Your image and text have been preserved so you can retry.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const updateItemField = (index: number, field: keyof FoodItem, rawValue: string) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (field === 'name' || field === 'unit') {
          return { ...item, [field]: rawValue };
        }
        const numeric = Math.max(0, Number(rawValue) || 0);
        // Scale macros proportionally when quantity is edited and old quantity > 0
        if (field === 'quantity' && item.quantity > 0 && numeric > 0) {
          const factor = numeric / item.quantity;
          const r1 = (n: number) => Math.round(n * factor * 10) / 10;
          return {
            ...item,
            quantity: numeric,
            calories: Math.round(item.calories * factor),
            protein: r1(item.protein),
            carbs: r1(item.carbs),
            fat: r1(item.fat),
            fibre: r1(item.fibre || 0),
            sugar: r1(item.sugar || 0),
          };
        }
        return { ...item, [field]: numeric };
      })
    );
  };

  const addEmptyItem = () => {
    setItems((prev) => [
      ...prev,
      {
        name: 'Custom Food Item',
        quantity: 1,
        unit: 'serving',
        calories: 100,
        protein: 4,
        carbs: 15,
        fat: 2,
        fibre: 1,
        sugar: 1,
        isEstimated: false,
      },
    ]);
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleConfirmSave = async () => {
    if (items.length === 0) {
      setError('Add at least one food item before saving this meal.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/meals', {
        method: 'POST',
        body: {
          mealType,
          title: mealTitle.trim() || 'Logged Meal',
          foodItems: items,
          aiProviderUsed: analysis?.aiMeta.providerUsed || 'manual',
          imageBase64: imageDataUrl || undefined,
          imageMimeType: 'image/jpeg',
          notes: notes.trim(),
        },
      });
      router.push('/dashboard');
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to save confirmed meal.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="AI Food Scanner"
      subtitle="Capture a meal photo, describe what you ate, or combine both for accurate macro breakdown."
    >
      {error ? (
        <Card className="border-destructive/40 bg-destructive/10">
          <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-2.5 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link href="/settings">
                <Button variant="outline" size="sm">
                  AI Settings
                </Button>
              </Link>
              <Button size="sm" onClick={() => runAnalysis()} disabled={analyzing}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Capture & Description Input */}
        <Card className="lg:col-span-5 h-fit">
          <CardHeader>
            <CardTitle>1. Capture or Describe Meal</CardTitle>
            <CardDescription>
              Combine a photo with notes (e.g. number of rotis or bowl size) for best accuracy.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Camera Viewfinder */}
            {cameraOpen ? (
              <div className="space-y-2.5">
                <div className="relative overflow-hidden rounded-2xl border border-border bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full max-h-72 object-cover"
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="button" className="flex-1" onClick={captureFromCamera}>
                    <Camera className="h-4 w-4" />
                    Capture Photo
                  </Button>
                  <Button type="button" variant="outline" onClick={stopCamera}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : null}

            {/* Uploaded/Captured Image Preview */}
            {imageDataUrl && !cameraOpen ? (
              <div className="relative overflow-hidden rounded-2xl border border-border bg-secondary/40">
                <img
                  src={imageDataUrl}
                  alt="Meal preview"
                  className="w-full max-h-64 object-cover"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="absolute top-2.5 right-2.5 h-8 w-8 rounded-full"
                  onClick={() => setImageDataUrl(null)}
                  aria-label="Remove image"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : null}

            {!cameraOpen ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Button type="button" variant="outline" onClick={startCamera}>
                  <Video className="h-4 w-4" />
                  Use Camera
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="h-4 w-4" />
                  Upload Photo
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="food-desc">Meal Description (optional with photo)</Label>
              <textarea
                id="food-desc"
                rows={4}
                placeholder="e.g., Two rotis, one bowl of dal, paneer sabzi and some rice."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-input bg-background/60 p-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Quick Examples
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setDescription(sample)}
                    className="rounded-lg border border-border bg-secondary/40 px-2.5 py-1 text-left text-[11px] text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={analyzing || (!description.trim() && !imageDataUrl)}
              onClick={() => runAnalysis()}
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing with AI...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze Meal
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Right: Meal Confirmation Screen */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>2. Review & Confirm Meal</CardTitle>
                <CardDescription>
                  Adjust quantities, add or remove items, then confirm to log into your diary.
                </CardDescription>
              </div>
              {analysis?.aiMeta ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Analyzed by {analysis.aiMeta.providerUsed.toUpperCase()}
                  {analysis.aiMeta.fallbackUsed ? ' (Fallback)' : ''}
                </span>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className="space-y-5">
            {!analysis && items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border py-14 px-6 text-center space-y-3">
                <Sparkles className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium">Waiting for food analysis</p>
                <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                  Upload a photo or enter a description on the left to identify individual items,
                  portions, and macros—or add an item manually below.
                </p>
                <Button variant="outline" size="sm" onClick={addEmptyItem}>
                  <Plus className="h-4 w-4" />
                  Add Manual Item
                </Button>
              </div>
            ) : (
              <>
                {/* Disclaimer */}
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 dark:text-amber-300">
                  {analysis?.disclaimer ||
                    'Nutrition estimates are approximate. Review portions before saving.'}
                </div>

                {/* Clarification Questions if uncertain */}
                {analysis?.needsClarification && analysis.clarificationQuestions.length > 0 ? (
                  <div className="rounded-xl border border-primary/30 bg-accent/50 p-3.5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-accent-foreground">
                      <HelpCircle className="h-4 w-4 text-primary" />
                      AI needs quick clarification for better accuracy:
                    </div>
                    <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-1">
                      {analysis.clarificationQuestions.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add clarification (e.g. medium bowls, 1 tsp ghee)"
                        value={clarificationText}
                        onChange={(e) => setClarificationText(e.target.value)}
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={!clarificationText.trim() || analyzing}
                        onClick={() => runAnalysis(clarificationText)}
                      >
                        Refine
                      </Button>
                    </div>
                  </div>
                ) : null}

                {/* Meal Meta */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="meal-title">Meal Title</Label>
                    <Input
                      id="meal-title"
                      value={mealTitle}
                      onChange={(e) => setMealTitle(e.target.value)}
                      placeholder="e.g., Indian Thali"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="meal-type">Meal Category</Label>
                    <select
                      id="meal-type"
                      value={mealType}
                      onChange={(e) => setMealType(e.target.value as MealType)}
                      className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm"
                    >
                      <option value="breakfast">Breakfast</option>
                      <option value="lunch">Lunch</option>
                      <option value="evening_snacks">Evening Snacks</option>
                      <option value="dinner">Dinner</option>
                      <option value="custom">Custom Meal</option>
                    </select>
                  </div>
                </div>

                {/* Live Meal Totals */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-2xl border border-border bg-secondary/40 p-3">
                  {[
                    { label: 'Calories', val: `${totals.calories}` },
                    { label: 'Protein', val: `${totals.protein}g` },
                    { label: 'Carbs', val: `${totals.carbs}g` },
                    { label: 'Fat', val: `${totals.fat}g` },
                    { label: 'Fibre', val: `${totals.fibre}g` },
                    { label: 'Sugar', val: `${totals.sugar}g` },
                  ].map((t) => (
                    <div key={t.label} className="text-center">
                      <p className="text-[10px] uppercase text-muted-foreground">{t.label}</p>
                      <p className="font-mono text-sm font-bold text-foreground">{t.val}</p>
                    </div>
                  ))}
                </div>

                {/* Editable Food Items */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>Recognized Food Items ({items.length})</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addEmptyItem}>
                      <Plus className="h-3.5 w-3.5" />
                      Add Item
                    </Button>
                  </div>

                  {items.map((item, idx) => (
                    <div
                      key={`${idx}-${item.name}`}
                      className="rounded-xl border border-border bg-secondary/20 p-3 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          value={item.name}
                          onChange={(e) => updateItemField(idx, 'name', e.target.value)}
                          placeholder="Food name"
                          className="font-medium"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-destructive shrink-0"
                          onClick={() => removeItem(idx)}
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] text-muted-foreground">Qty</span>
                          <Input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={item.quantity}
                            onChange={(e) => updateItemField(idx, 'quantity', e.target.value)}
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Unit</span>
                          <Input
                            value={item.unit}
                            onChange={(e) => updateItemField(idx, 'unit', e.target.value)}
                            className="h-8 text-xs"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Calories</span>
                          <Input
                            type="number"
                            min="0"
                            value={item.calories}
                            onChange={(e) => updateItemField(idx, 'calories', e.target.value)}
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Protein (g)</span>
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.protein}
                            onChange={(e) => updateItemField(idx, 'protein', e.target.value)}
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Carbs (g)</span>
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.carbs}
                            onChange={(e) => updateItemField(idx, 'carbs', e.target.value)}
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Fat (g)</span>
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.fat}
                            onChange={(e) => updateItemField(idx, 'fat', e.target.value)}
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Fibre (g)</span>
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.fibre ?? 0}
                            onChange={(e) => updateItemField(idx, 'fibre', e.target.value)}
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-muted-foreground">Sugar (g)</span>
                          <Input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.sugar ?? 0}
                            onChange={(e) => updateItemField(idx, 'sugar', e.target.value)}
                            className="h-8 text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="meal-notes">Notes (optional)</Label>
                  <Input
                    id="meal-notes"
                    placeholder="e.g., Post-workout lunch"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <Button
                  type="button"
                  size="lg"
                  className="w-full"
                  disabled={saving || items.length === 0}
                  onClick={handleConfirmSave}
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving Confirmed Meal...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Confirm & Save Meal ({totals.calories} kcal)
                    </>
                  )}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
