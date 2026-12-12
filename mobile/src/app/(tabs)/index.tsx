import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Activity,
  Bot,
  Camera,
  Droplets,
  Flame,
  Scale,
  TrendingUp,
} from 'lucide-react-native';
import { MacroBar } from '@/components/ui/MacroBar';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest, ApiClientError } from '@/lib/api';
import type { DashboardOverview } from '@/lib/types';

export default function DashboardScreen() {
  const router = useRouter();
  const { user, dataVersion } = useAuth();
  const { colors } = useTheme();

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const data = await apiRequest<DashboardOverview>('/nutrition/dashboard');
      setOverview(data);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load dashboard metrics.'
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, dataVersion]);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard])
  );

  const firstName = user?.name?.split(' ')[0] || 'Athlete';

  return (
    <ScreenShell
      title={`Hi, ${firstName}`}
      subtitle={
        overview
          ? `${overview.localDateKey} (${overview.timezone})`
          : 'Your live nutrition & fitness summary'
      }
      refreshing={refreshing}
      onRefresh={loadDashboard}
      rightAction={
        <Pressable
          onPress={() => router.push('/(tabs)/scanner')}
          style={[styles.scanFab, { backgroundColor: colors.primary }]}
        >
          <Camera size={16} color={colors.primaryText} />
          <Text style={[styles.scanFabText, { color: colors.primaryText }]}>Scan</Text>
        </Pressable>
      }
    >
      {error ? (
        <View
          style={[
            styles.errBox,
            { backgroundColor: colors.dangerBg, borderColor: colors.danger },
          ]}
        >
          <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
        </View>
      ) : null}

      {/* Calorie Hero Card */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>Daily Calorie Budget</Text>
        <View style={styles.heroRow}>
          <ProgressRing
            value={overview?.consumed.calories ?? 0}
            max={overview?.targets.caloriesTarget ?? 2000}
            size={128}
            strokeWidth={11}
          >
            <Text style={[styles.ringBig, { color: colors.text }]}>
              {overview?.consumed.calories ?? 0}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 11 }}>
              of {overview?.targets.caloriesTarget ?? 2000} kcal
            </Text>
          </ProgressRing>

          <View style={styles.heroStats}>
            <View style={[styles.miniStat, { backgroundColor: colors.cardMuted }]}>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Remaining</Text>
              <Text style={{ color: colors.primary, fontSize: 18, fontWeight: '800' }}>
                {overview?.remainingCalories ?? 0} kcal
              </Text>
            </View>
            <View style={[styles.miniStat, { backgroundColor: colors.cardMuted }]}>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Goal Completion</Text>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                {overview?.goalCompletionPct ?? 0}%
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Macro Bars */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.cardTitle, { color: colors.text }]}>Macronutrients</Text>
        <MacroBar
          label="Protein"
          consumed={overview?.consumed.protein ?? 0}
          target={overview?.targets.proteinTargetG ?? 120}
          color={colors.primary}
        />
        <MacroBar
          label="Carbohydrates"
          consumed={overview?.consumed.carbs ?? 0}
          target={overview?.targets.carbsTargetG ?? 230}
          color={colors.emerald}
        />
        <MacroBar
          label="Fat"
          consumed={overview?.consumed.fat ?? 0}
          target={overview?.targets.fatTargetG ?? 65}
          color={colors.amber}
        />
      </View>

      {/* KPI Grid */}
      <View style={styles.kpiGrid}>
        {[
          {
            label: 'Water',
            value: `${overview?.waterIntakeMl ?? 0} ml`,
            sub: `/ ${overview?.targets.waterTargetMl ?? 2500} ml`,
            Icon: Droplets,
          },
          {
            label: 'Weight',
            value:
              overview?.currentWeightKg != null ? `${overview.currentWeightKg} kg` : '—',
            sub:
              overview?.targetWeightKg != null
                ? `Goal ${overview.targetWeightKg} kg`
                : 'Log weight',
            Icon: Scale,
          },
          {
            label: '7d Avg',
            value: `${overview?.weeklyCalorieAverage ?? 0} kcal`,
            sub: 'Active days',
            Icon: TrendingUp,
          },
          {
            label: 'Streak',
            value: `${overview?.trackingStreak ?? 0} days`,
            sub: 'Consecutive',
            Icon: Flame,
          },
        ].map(({ label, value, sub, Icon }) => (
          <View
            key={label}
            style={[
              styles.kpiCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.kpiTop}>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
              <Icon size={16} color={colors.primary} />
            </View>
            <Text style={[styles.kpiVal, { color: colors.text }]}>{value}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 11 }}>{sub}</Text>
          </View>
        ))}
      </View>

      {/* Quick Shortcuts */}
      <View style={styles.row2}>
        <Pressable
          onPress={() => router.push('/(tabs)/fitness')}
          style={[
            styles.quickBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Activity size={18} color={colors.primary} />
          <Text style={[styles.quickText, { color: colors.text }]}>Log Water / Weight</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(tabs)/assistant')}
          style={[
            styles.quickBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Bot size={18} color={colors.primary} />
          <Text style={[styles.quickText, { color: colors.text }]}>Ask AI Coach</Text>
        </Pressable>
      </View>

      {/* Today's Meals */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.mealHeader}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Today’s Meals</Text>
          <Pressable onPress={() => router.push('/(tabs)/diary')}>
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
              Open Diary →
            </Text>
          </Pressable>
        </View>

        {overview?.todayMeals && overview.todayMeals.length > 0 ? (
          overview.todayMeals.map((meal) => (
            <View
              key={meal._id}
              style={[styles.mealRow, { borderTopColor: colors.border }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.primary, fontSize: 10, fontWeight: '800' }}>
                  {meal.mealType.replace('_', ' ').toUpperCase()}
                </Text>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', marginTop: 2 }}>
                  {meal.title || meal.foodItems[0]?.name || 'Logged Meal'}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }} numberOfLines={1}>
                  {meal.foodItems.map((f) => f.name).join(', ')}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '800' }}>
                  {meal.totalCalories} kcal
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                  P {meal.totalProtein}g
                </Text>
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyBox}>
            <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center' }}>
              No meals logged today yet. Tap Scan to analyze your meal!
            </Text>
          </View>
        )}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  scanFab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  scanFabText: { fontSize: 13, fontWeight: '800' },
  errBox: { borderWidth: 1, borderRadius: 12, padding: 12 },
  card: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringBig: { fontSize: 22, fontWeight: '800' },
  heroStats: { flex: 1, gap: 10 },
  miniStat: { borderRadius: 14, padding: 12, gap: 2 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.5%',
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 4,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiVal: { fontSize: 19, fontWeight: '800', marginTop: 4 },
  row2: { flexDirection: 'row', gap: 10 },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
  },
  quickText: { fontSize: 13, fontWeight: '700' },
  mealHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  emptyBox: {
    paddingVertical: 14,
  },
});
