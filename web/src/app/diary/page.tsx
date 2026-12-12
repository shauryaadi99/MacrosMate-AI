'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookmarkPlus,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Heart,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { apiRequest, ApiClientError } from '@/lib/api';
import type { DailyGoal, FoodItem, MealRecord } from '@/lib/types';

type MealType = MealRecord['mealType'];

interface DailyNutritionResponse {
  localDateKey: string;
  timezone: string;
  targets: DailyGoal;
  consumed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    sugar: number;
  };
  remainingCalories: number;
  mealsCount: number;
  groupedMeals: Record<MealType, MealRecord[]>;
  meals: MealRecord[];
}

interface SavedMealRecord {
  _id: string;
  name: string;
  mealType: MealType;
  isFavorite: boolean;
  foodItems: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

const MEAL_SECTIONS: Array<{ key: MealType; label: string }> = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'evening_snacks', label: 'Evening Snacks' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'custom', label: 'Custom Meals' },
];

function shiftDateKey(dateKey: string, deltaDays: number) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export default function DiaryPage() {
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [summary, setSummary] = useState<DailyNutritionResponse | null>(null);
  const [savedMeals, setSavedMeals] = useState<SavedMealRecord[]>([]);
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyResults, setHistoryResults] = useState<MealRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Modal state for Add / Edit meal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [formMealType, setFormMealType] = useState<MealType>('lunch');
  const [formTitle, setFormTitle] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formItems, setFormItems] = useState<FoodItem[]>([
    {
      name: '',
      quantity: 1,
      unit: 'serving',
      calories: 200,
      protein: 10,
      carbs: 25,
      fat: 6,
      fibre: 2,
      sugar: 2,
    },
  ]);

  const loadDiary = useCallback(async (dateOverride?: string) => {
    setLoading(true);
    setError(null);
    try {
      const target = dateOverride ?? selectedDate;
      const query = target ? `?date=${encodeURIComponent(target)}` : '';
      const [dailyRes, savedRes] = await Promise.all([
        apiRequest<DailyNutritionResponse>(`/nutrition/daily${query}`),
        apiRequest<{ savedMeals: SavedMealRecord[] }>('/saved-meals'),
      ]);
      setSummary(dailyRes);
      if (!target) {
        setSelectedDate(dailyRes.localDateKey);
      }
      setSavedMeals(savedRes.savedMeals);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load food diary.');
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadDiary('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDateChange = (nextKey: string) => {
    setSelectedDate(nextKey);
    loadDiary(nextKey);
  };

  const openCreateModal = (defaultType: MealType = 'lunch') => {
    setEditingMealId(null);
    setFormMealType(defaultType);
    setFormTitle('');
    setFormNotes('');
    setFormItems([
      {
        name: '',
        quantity: 1,
        unit: 'serving',
        calories: 200,
        protein: 10,
        carbs: 25,
        fat: 6,
        fibre: 2,
        sugar: 2,
      },
    ]);
    setEditorOpen(true);
  };

  const openEditModal = (meal: MealRecord) => {
    setEditingMealId(meal._id);
    setFormMealType(meal.mealType);
    setFormTitle(meal.title || '');
    setFormNotes((meal as unknown as { notes?: string }).notes || '');
    setFormItems(
      meal.foodItems.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unit: i.unit,
        calories: i.calories,
        protein: i.protein,
        carbs: i.carbs,
        fat: i.fat,
        fibre: i.fibre ?? 0,
        sugar: i.sugar ?? 0,
      }))
    );
    setEditorOpen(true);
  };

  const handleSaveMealForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('editor');
    setError(null);
    setNotice(null);

    try {
      const cleanedItems = formItems.filter((i) => i.name.trim());
      if (cleanedItems.length === 0) {
        setError('Add at least one food item with a name.');
        setBusyId(null);
        return;
      }

      if (editingMealId) {
        await apiRequest(`/meals/${editingMealId}`, {
          method: 'PUT',
          body: {
            mealType: formMealType,
            title: formTitle.trim(),
            notes: formNotes.trim(),
            foodItems: cleanedItems,
          },
        });
        setNotice('Meal updated.');
      } else {
        const targetIso = selectedDate
          ? new Date(`${selectedDate}T12:00:00.000Z`).toISOString()
          : undefined;
        await apiRequest('/meals', {
          method: 'POST',
          body: {
            mealType: formMealType,
            title: formTitle.trim() || 'Manual Meal',
            notes: formNotes.trim(),
            date: targetIso,
            foodItems: cleanedItems,
            aiProviderUsed: 'manual',
          },
        });
        setNotice('Meal added to diary.');
      }
      setEditorOpen(false);
      await loadDiary(selectedDate);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save meal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMeal = async (mealId: string) => {
    setBusyId(mealId);
    setNotice(null);
    try {
      await apiRequest(`/meals/${mealId}`, { method: 'DELETE' });
      setNotice('Meal deleted.');
      await loadDiary(selectedDate);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to delete meal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicateMeal = async (mealId: string) => {
    setBusyId(`dup-${mealId}`);
    setNotice(null);
    try {
      await apiRequest(`/meals/${mealId}/duplicate`, {
        method: 'POST',
        body: selectedDate
          ? { date: new Date(`${selectedDate}T12:00:00.000Z`).toISOString() }
          : {},
      });
      setNotice('Meal duplicated into this date.');
      await loadDiary(selectedDate);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to duplicate meal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveTemplate = async (meal: MealRecord) => {
    setBusyId(`save-${meal._id}`);
    setNotice(null);
    try {
      await apiRequest('/saved-meals', {
        method: 'POST',
        body: {
          name: meal.title || meal.foodItems[0]?.name || 'Saved Meal',
          mealType: meal.mealType,
          isFavorite: true,
          foodItems: meal.foodItems.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            calories: i.calories,
            protein: i.protein,
            carbs: i.carbs,
            fat: i.fat,
            fibre: i.fibre ?? 0,
            sugar: i.sugar ?? 0,
          })),
        },
      });
      setNotice('Saved to your reusable meal templates.');
      await loadDiary(selectedDate);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save template.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLogSavedMeal = async (savedMealId: string) => {
    setBusyId(`log-${savedMealId}`);
    setNotice(null);
    try {
      await apiRequest(`/saved-meals/${savedMealId}/log`, {
        method: 'POST',
        body: selectedDate
          ? { date: new Date(`${selectedDate}T12:00:00.000Z`).toISOString() }
          : {},
      });
      setNotice('Saved meal logged to diary.');
      await loadDiary(selectedDate);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to log saved meal.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSavedMeal = async (savedMealId: string) => {
    setBusyId(`delsaved-${savedMealId}`);
    try {
      await apiRequest(`/saved-meals/${savedMealId}`, { method: 'DELETE' });
      await loadDiary(selectedDate);
    } finally {
      setBusyId(null);
    }
  };

  const handleHistorySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!historyQuery.trim()) return;
    setBusyId('search');
    try {
      const data = await apiRequest<{ meals: MealRecord[] }>(
        `/meals?search=${encodeURIComponent(historyQuery.trim())}&limit=10`
      );
      setHistoryResults(data.meals);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Search failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppShell
      title="Food Diary"
      subtitle="Review confirmed meals, edit portions, reuse templates, and track daily macros."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => openCreateModal('lunch')}>
            <Plus className="h-4 w-4" />
            Add Manual Meal
          </Button>
          <Link href="/scanner">
            <Button size="sm">
              <Camera className="h-4 w-4" />
              Scan Meal
            </Button>
          </Link>
        </div>
      }
    >
      {/* Date Filter Bar */}
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => selectedDate && handleDateChange(shiftDateKey(selectedDate, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="flex items-center gap-2 rounded-xl border border-input bg-background/60 px-3 h-10">
              <Calendar className="h-4 w-4 text-primary" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="bg-transparent text-sm font-mono focus:outline-none"
              />
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => selectedDate && handleDateChange(shiftDateKey(selectedDate, 1))}
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => handleDateChange('')}>
              Today
            </Button>
          </div>

          {summary ? (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 text-center sm:text-right">
              {[
                {
                  label: 'Calories',
                  val: `${summary.consumed.calories}`,
                  target: `/ ${summary.targets.caloriesTarget}`,
                },
                {
                  label: 'Protein',
                  val: `${summary.consumed.protein}g`,
                  target: `/ ${summary.targets.proteinTargetG}g`,
                },
                {
                  label: 'Carbs',
                  val: `${summary.consumed.carbs}g`,
                  target: `/ ${summary.targets.carbsTargetG}g`,
                },
                {
                  label: 'Fat',
                  val: `${summary.consumed.fat}g`,
                  target: `/ ${summary.targets.fatTargetG}g`,
                },
                {
                  label: 'Fibre',
                  val: `${summary.consumed.fibre}g`,
                  target: `/ ${summary.targets.fibreTargetG}g`,
                },
                {
                  label: 'Sugar',
                  val: `${summary.consumed.sugar}g`,
                  target: `≤ ${summary.targets.sugarLimitG}g`,
                },
              ].map((s) => (
                <div key={s.label}>
                  <p className="text-[10px] uppercase text-muted-foreground">{s.label}</p>
                  <p className="font-mono text-xs font-bold">{s.val}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">{s.target}</p>
                </div>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {notice ? (
        <div className="rounded-xl border border-primary/40 bg-accent px-4 py-2.5 text-sm text-accent-foreground">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Meal Categories */}
        <div className="lg:col-span-8 space-y-4">
          {loading ? (
            <Card>
              <CardContent className="p-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading meals...
              </CardContent>
            </Card>
          ) : (
            MEAL_SECTIONS.map((section) => {
              const list = summary?.groupedMeals[section.key] || [];
              const sectionCalories = Math.round(
                list.reduce((sum, m) => sum + (m.totalCalories || 0), 0)
              );

              return (
                <Card key={section.key}>
                  <CardHeader className="flex flex-row items-center justify-between pb-3">
                    <div>
                      <CardTitle className="text-base">{section.label}</CardTitle>
                      <CardDescription className="font-mono text-xs">
                        {list.length} {list.length === 1 ? 'meal' : 'meals'} • {sectionCalories} kcal
                      </CardDescription>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openCreateModal(section.key)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {list.length === 0 ? (
                      <p className="text-xs text-muted-foreground py-2">
                        No entries logged under {section.label.toLowerCase()}.
                      </p>
                    ) : (
                      list.map((meal) => (
                        <div
                          key={meal._id}
                          className="rounded-xl border border-border bg-secondary/25 p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-3">
                              {meal.imageUrl ? (
                                <img
                                  src={meal.imageUrl}
                                  alt={meal.title || section.label}
                                  className="h-12 w-12 rounded-lg object-cover border border-border"
                                />
                              ) : null}
                              <div>
                                <p className="font-semibold text-sm">
                                  {meal.title || section.label}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  Source: {meal.aiProviderUsed.toUpperCase()} •{' '}
                                  {new Date(meal.date).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Save as reusable template"
                                onClick={() => handleSaveTemplate(meal)}
                                disabled={busyId === `save-${meal._id}`}
                              >
                                <BookmarkPlus className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Duplicate meal"
                                onClick={() => handleDuplicateMeal(meal._id)}
                                disabled={busyId === `dup-${meal._id}`}
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Edit meal"
                                onClick={() => openEditModal(meal)}
                              >
                                <Edit3 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive"
                                title="Delete meal"
                                onClick={() => handleDeleteMeal(meal._id)}
                                disabled={busyId === meal._id}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>

                          <div className="space-y-1 text-xs">
                            {meal.foodItems.map((item, idx) => (
                              <div
                                key={`${meal._id}-item-${idx}`}
                                className="flex items-center justify-between text-muted-foreground"
                              >
                                <span>
                                  {item.name} ({item.quantity} {item.unit})
                                </span>
                                <span className="font-mono">
                                  {item.calories} kcal • P {item.protein}g • C {item.carbs}g • F{' '}
                                  {item.fat}g
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-wrap gap-3 border-t border-border/60 pt-2 font-mono text-xs font-semibold">
                            <span className="text-primary">{meal.totalCalories} kcal</span>
                            <span>P {meal.totalProtein}g</span>
                            <span>C {meal.totalCarbs}g</span>
                            <span>F {meal.totalFat}g</span>
                            <span className="text-muted-foreground">Fibre {meal.totalFibre}g</span>
                            <span className="text-muted-foreground">Sugar {meal.totalSugar}g</span>
                          </div>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Right Sidebar: Saved Templates & Food History Search */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Heart className="h-4 w-4 text-primary" />
                Saved Meal Templates
              </CardTitle>
              <CardDescription>Log your favorite meals in one click.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {savedMeals.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Use the bookmark icon on any logged meal to save it as a reusable template.
                </p>
              ) : (
                savedMeals.map((tpl) => (
                  <div
                    key={tpl._id}
                    className="rounded-xl border border-border bg-secondary/25 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium truncate">{tpl.name}</span>
                      <span className="font-mono text-xs text-primary shrink-0">
                        {tpl.totalCalories} kcal
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={busyId === `log-${tpl._id}`}
                        onClick={() => handleLogSavedMeal(tpl._id)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Log to {selectedDate || 'Today'}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-destructive h-8 w-8"
                        onClick={() => handleDeleteSavedMeal(tpl._id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Search className="h-4 w-4 text-primary" />
                Search Food History
              </CardTitle>
              <CardDescription>Find past meals and reuse them today.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <form onSubmit={handleHistorySearch} className="flex gap-2">
                <Input
                  placeholder="e.g. paneer, dosa, oats"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                />
                <Button type="submit" size="sm" disabled={busyId === 'search'}>
                  Find
                </Button>
              </form>

              {historyResults.length > 0 ? (
                <div className="space-y-2">
                  {historyResults.map((m) => (
                    <div
                      key={m._id}
                      className="rounded-xl border border-border p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">
                          {m.title || m.foodItems[0]?.name}
                        </p>
                        <p className="text-[11px] font-mono text-muted-foreground">
                          {m.localDateKey} • {m.totalCalories} kcal
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDuplicateMeal(m._id)}
                      >
                        Reuse
                      </Button>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add / Edit Meal Modal */}
      {editorOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{editingMealId ? 'Edit Meal' : 'Add Manual Meal'}</CardTitle>
                <CardDescription>
                  Totals automatically recalculate from your food items.
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setEditorOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveMealForm} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Meal Title</Label>
                    <Input
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder="e.g. Protein Oats"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Category</Label>
                    <select
                      value={formMealType}
                      onChange={(e) => setFormMealType(e.target.value as MealType)}
                      className="flex h-10 w-full rounded-xl border border-input bg-background/60 px-3 text-sm"
                    >
                      {MEAL_SECTIONS.map((s) => (
                        <option key={s.key} value={s.key}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label>Food Items</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setFormItems((prev) => [
                          ...prev,
                          {
                            name: '',
                            quantity: 1,
                            unit: 'serving',
                            calories: 100,
                            protein: 5,
                            carbs: 10,
                            fat: 3,
                            fibre: 1,
                            sugar: 1,
                          },
                        ])
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Item
                    </Button>
                  </div>

                  {formItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border p-3 space-y-2 bg-secondary/20"
                    >
                      <div className="flex gap-2">
                        <Input
                          required
                          placeholder="Food item name"
                          value={item.name}
                          onChange={(e) =>
                            setFormItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, name: e.target.value } : x
                              )
                            )
                          }
                        />
                        {formItems.length > 1 ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            onClick={() =>
                              setFormItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {(
                          [
                            ['quantity', 'Qty'],
                            ['unit', 'Unit'],
                            ['calories', 'kcal'],
                            ['protein', 'Prot(g)'],
                            ['carbs', 'Carb(g)'],
                            ['fat', 'Fat(g)'],
                          ] as const
                        ).map(([field, label]) => (
                          <div key={field}>
                            <span className="text-[10px] text-muted-foreground">{label}</span>
                            <Input
                              type={field === 'unit' ? 'text' : 'number'}
                              step={field === 'unit' ? undefined : '0.1'}
                              value={item[field]}
                              onChange={(e) =>
                                setFormItems((prev) =>
                                  prev.map((x, i) =>
                                    i === idx
                                      ? {
                                          ...x,
                                          [field]:
                                            field === 'unit'
                                              ? e.target.value
                                              : Math.max(0, Number(e.target.value) || 0),
                                        }
                                      : x
                                  )
                                )
                              }
                              className="h-8 text-xs font-mono"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  <Label>Notes (optional)</Label>
                  <Input
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Optional notes"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={busyId === 'editor'}>
                    {busyId === 'editor' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : null}
                    {editingMealId ? 'Save Changes' : 'Add Meal'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </AppShell>
  );
}
