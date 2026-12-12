import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  BookmarkPlus,
  Camera,
  ChevronLeft,
  ChevronRight,
  Copy,
  Heart,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest, ApiClientError } from '@/lib/api';
import type { DailyGoal, FoodItem, MealRecord, MealType } from '@/lib/types';

interface DailySummary {
  localDateKey: string;
  targets: DailyGoal;
  consumed: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    sugar: number;
  };
  groupedMeals: Record<MealType, MealRecord[]>;
}

interface SavedMeal {
  _id: string;
  name: string;
  mealType: MealType;
  totalCalories: number;
}

const SECTIONS: Array<{ key: MealType; label: string }> = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'evening_snacks', label: 'Evening Snacks' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'custom', label: 'Custom Meals' },
];

function shiftDateKey(key: string, delta: number) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

export default function DiaryScreen() {
  const router = useRouter();
  const { dataVersion, notifyDataChanged } = useAuth();
  const { colors } = useTheme();

  const [selectedDate, setSelectedDate] = useState('');
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<MealRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Manual Meal Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [formType, setFormType] = useState<MealType>('lunch');
  const [formTitle, setFormTitle] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemCalories, setItemCalories] = useState('250');
  const [itemProtein, setItemProtein] = useState('15');
  const [itemCarbs, setItemCarbs] = useState('30');
  const [itemFat, setItemFat] = useState('8');
  const [savingModal, setSavingModal] = useState(false);

  const loadDiary = useCallback(async (dateOverride?: string) => {
    setRefreshing(true);
    setError(null);
    try {
      const target = dateOverride ?? selectedDate;
      const q = target ? `?date=${encodeURIComponent(target)}` : '';
      const [daily, saved] = await Promise.all([
        apiRequest<DailySummary>(`/nutrition/daily${q}`),
        apiRequest<{ savedMeals: SavedMeal[] }>('/saved-meals'),
      ]);
      setSummary(daily);
      if (!target) setSelectedDate(daily.localDateKey);
      setSavedMeals(saved.savedMeals);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load diary.');
    } finally {
      setRefreshing(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    loadDiary(selectedDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataVersion]);

  useFocusEffect(
    useCallback(() => {
      loadDiary(selectedDate);
    }, [loadDiary, selectedDate])
  );

  const changeDate = (next: string) => {
    setSelectedDate(next);
    loadDiary(next);
  };

  const handleDuplicate = async (mealId: string) => {
    await apiRequest(`/meals/${mealId}/duplicate`, {
      method: 'POST',
      body: selectedDate
        ? { date: new Date(`${selectedDate}T12:00:00.000Z`).toISOString() }
        : {},
    });
    notifyDataChanged();
    await loadDiary(selectedDate);
  };

  const handleDelete = async (mealId: string) => {
    await apiRequest(`/meals/${mealId}`, { method: 'DELETE' });
    notifyDataChanged();
    await loadDiary(selectedDate);
  };

  const handleSaveTemplate = async (meal: MealRecord) => {
    await apiRequest('/saved-meals', {
      method: 'POST',
      body: {
        name: meal.title || meal.foodItems[0]?.name || 'Saved Meal',
        mealType: meal.mealType,
        isFavorite: true,
        foodItems: meal.foodItems.map((i: FoodItem) => ({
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
    await loadDiary(selectedDate);
  };

  const handleLogSaved = async (id: string) => {
    await apiRequest(`/saved-meals/${id}/log`, {
      method: 'POST',
      body: selectedDate
        ? { date: new Date(`${selectedDate}T12:00:00.000Z`).toISOString() }
        : {},
    });
    notifyDataChanged();
    await loadDiary(selectedDate);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    const res = await apiRequest<{ meals: MealRecord[] }>(
      `/meals?search=${encodeURIComponent(searchQuery.trim())}&limit=8`
    );
    setSearchResults(res.meals);
  };

  const handleAddManualMeal = async () => {
    if (!itemName.trim()) return;
    setSavingModal(true);
    try {
      await apiRequest('/meals', {
        method: 'POST',
        body: {
          mealType: formType,
          title: formTitle.trim() || itemName.trim(),
          date: selectedDate
            ? new Date(`${selectedDate}T12:00:00.000Z`).toISOString()
            : undefined,
          aiProviderUsed: 'manual',
          foodItems: [
            {
              name: itemName.trim(),
              quantity: 1,
              unit: 'serving',
              calories: Number(itemCalories) || 0,
              protein: Number(itemProtein) || 0,
              carbs: Number(itemCarbs) || 0,
              fat: Number(itemFat) || 0,
            },
          ],
        },
      });
      setModalOpen(false);
      setFormTitle('');
      setItemName('');
      notifyDataChanged();
      await loadDiary(selectedDate);
    } finally {
      setSavingModal(false);
    }
  };

  return (
    <ScreenShell
      title="Food Diary"
      subtitle="Meals, daily macros, templates & history"
      refreshing={refreshing}
      onRefresh={() => loadDiary(selectedDate)}
      rightAction={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            onPress={() => setModalOpen(true)}
            style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Plus size={18} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/(tabs)/scanner')}
            style={[styles.iconBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <Camera size={18} color={colors.primaryText} />
          </Pressable>
        </View>
      }
    >
      {/* Date Navigation */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.dateRow}>
          <Pressable
            onPress={() => selectedDate && changeDate(shiftDateKey(selectedDate, -1))}
            style={[styles.iconBtn, { borderColor: colors.border, backgroundColor: colors.cardMuted }]}
          >
            <ChevronLeft size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800' }}>
            {selectedDate || 'Today'}
          </Text>
          <Pressable
            onPress={() => selectedDate && changeDate(shiftDateKey(selectedDate, 1))}
            style={[styles.iconBtn, { borderColor: colors.border, backgroundColor: colors.cardMuted }]}
          >
            <ChevronRight size={18} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => changeDate('')}
            style={[styles.todayBtn, { backgroundColor: colors.accentBg }]}
          >
            <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '700' }}>
              Today
            </Text>
          </Pressable>
        </View>

        {summary ? (
          <View style={styles.macroStrip}>
            {[
              { label: 'kcal', val: `${summary.consumed.calories}/${summary.targets.caloriesTarget}` },
              { label: 'Prot', val: `${summary.consumed.protein}g` },
              { label: 'Carb', val: `${summary.consumed.carbs}g` },
              { label: 'Fat', val: `${summary.consumed.fat}g` },
              { label: 'Fibre', val: `${summary.consumed.fibre}g` },
            ].map((m) => (
              <View key={m.label} style={{ alignItems: 'center' }}>
                <Text style={{ color: colors.textMuted, fontSize: 10 }}>{m.label}</Text>
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                  {m.val}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {error ? (
        <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
      ) : null}

      {/* Sections */}
      {SECTIONS.map((sec) => {
        const list = summary?.groupedMeals[sec.key] || [];
        return (
          <View
            key={sec.key}
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.secHeader}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
                {sec.label}
              </Text>
              <Pressable
                onPress={() => {
                  setFormType(sec.key);
                  setModalOpen(true);
                }}
              >
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
                  + Add
                </Text>
              </Pressable>
            </View>

            {list.length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                No entries yet.
              </Text>
            ) : (
              list.map((meal) => (
                <View
                  key={meal._id}
                  style={[
                    styles.mealItem,
                    { backgroundColor: colors.cardMuted, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.secHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
                        {meal.title || sec.label}
                      </Text>
                      <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
                        {meal.totalCalories} kcal • P {meal.totalProtein}g • C {meal.totalCarbs}g • F {meal.totalFat}g
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Pressable onPress={() => handleSaveTemplate(meal)}>
                        <BookmarkPlus size={16} color={colors.textMuted} />
                      </Pressable>
                      <Pressable onPress={() => handleDuplicate(meal._id)}>
                        <Copy size={16} color={colors.textMuted} />
                      </Pressable>
                      <Pressable onPress={() => handleDelete(meal._id)}>
                        <Trash2 size={16} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>
                  {meal.foodItems.map((f, idx) => (
                    <Text key={idx} style={{ color: colors.textMuted, fontSize: 12 }}>
                      • {f.name} ({f.quantity} {f.unit}) — {f.calories} kcal
                    </Text>
                  ))}
                </View>
              ))
            )}
          </View>
        );
      })}

      {/* Saved Templates */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.secHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Heart size={16} color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
              Saved Templates
            </Text>
          </View>
        </View>
        {savedMeals.length === 0 ? (
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            Tap the bookmark icon on any meal to save it for one-tap logging.
          </Text>
        ) : (
          savedMeals.map((tpl) => (
            <View
              key={tpl._id}
              style={[
                styles.tplRow,
                { backgroundColor: colors.cardMuted, borderColor: colors.border },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                  {tpl.name}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                  {tpl.totalCalories} kcal
                </Text>
              </View>
              <Pressable
                onPress={() => handleLogSaved(tpl._id)}
                style={[styles.todayBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: colors.primaryText, fontSize: 12, fontWeight: '800' }}>
                  + Log
                </Text>
              </Pressable>
            </View>
          ))
        )}
      </View>

      {/* Food History Search */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Search size={16} color={colors.primary} />
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
            Search Food History
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search paneer, roti, dosa..."
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
            ]}
          />
          <Pressable
            onPress={handleSearch}
            style={[styles.todayBtn, { backgroundColor: colors.primary, justifyContent: 'center' }]}
          >
            <Text style={{ color: colors.primaryText, fontSize: 13, fontWeight: '700' }}>
              Find
            </Text>
          </Pressable>
        </View>
        {searchResults.map((m) => (
          <View
            key={m._id}
            style={[
              styles.tplRow,
              { backgroundColor: colors.cardMuted, borderColor: colors.border },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>
                {m.title || m.foodItems[0]?.name}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                {m.localDateKey} • {m.totalCalories} kcal
              </Text>
            </View>
            <Pressable
              onPress={() => handleDuplicate(m._id)}
              style={[styles.todayBtn, { backgroundColor: colors.accentBg }]}
            >
              <Text style={{ color: colors.accentText, fontSize: 12, fontWeight: '700' }}>
                Reuse
              </Text>
            </Pressable>
          </View>
        ))}
      </View>

      {/* Add Manual Meal Modal */}
      <RNModal visible={modalOpen} transparent animationType="slide">
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            <View style={styles.secHeader}>
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800' }}>
                Add Manual Meal
              </Text>
              <Pressable onPress={() => setModalOpen(false)}>
                <X size={20} color={colors.textMuted} />
              </Pressable>
            </View>

            <ChoiceChips
              value={formType}
              onChange={setFormType}
              options={[
                { value: 'breakfast', label: 'Breakfast' },
                { value: 'lunch', label: 'Lunch' },
                { value: 'evening_snacks', label: 'Snacks' },
                { value: 'dinner', label: 'Dinner' },
                { value: 'custom', label: 'Custom' },
              ]}
            />

            <TextInput
              value={formTitle}
              onChangeText={setFormTitle}
              placeholder="Meal title (optional)"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            />
            <TextInput
              value={itemName}
              onChangeText={setItemName}
              placeholder="Food item name (required)"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                ['kcal', itemCalories, setItemCalories],
                ['Prot(g)', itemProtein, setItemProtein],
                ['Carb(g)', itemCarbs, setItemCarbs],
                ['Fat(g)', itemFat, setItemFat],
              ].map(([lbl, val, setter]) => (
                <View key={lbl as string} style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>{lbl as string}</Text>
                  <TextInput
                    value={val as string}
                    onChangeText={setter as (v: string) => void}
                    keyboardType="decimal-pad"
                    style={[
                      styles.input,
                      { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
                    ]}
                  />
                </View>
              ))}
            </View>

            <Pressable
              onPress={handleAddManualMeal}
              disabled={savingModal || !itemName.trim()}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              {savingModal ? (
                <ActivityIndicator color={colors.primaryText} />
              ) : (
                <Text style={{ color: colors.primaryText, fontSize: 15, fontWeight: '800' }}>
                  Save Meal
                </Text>
              )}
            </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </RNModal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  iconBtn: {
    width: 38,
    height: 38,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderWidth: 1, borderRadius: 20, padding: 15, gap: 10 },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  todayBtn: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  macroStrip: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 6 },
  secHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealItem: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  tplRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 10,
  },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, height: 42, fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  saveBtn: { height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
