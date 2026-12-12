import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Sparkles } from 'lucide-react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { SimpleBarChart, SimpleLineChart } from '@/components/ui/SvgCharts';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest, ApiClientError } from '@/lib/api';

interface AnalyticsPayload {
  rangeStart: string;
  rangeEnd: string;
  activeDaysCount: number;
  totalDays: number;
  targets: { caloriesTarget: number; proteinTargetG: number };
  averages: { calories: number; protein: number; carbs: number; fat: number };
  comparison: { caloriesDelta: number; previousActiveDaysCount: number };
  goalStats: { consistencyPct: number; daysMetProteinTarget: number };
  macroDistribution: Array<{ name: string; grams: number; percentage: number }>;
  dailySeries: Array<{ dateKey: string; label: string; calories: number; protein: number }>;
  weightProgression: Array<{ label: string; weightKg: number }>;
}

export default function AnalyticsScreen() {
  const { dataVersion } = useAuth();
  const { colors } = useTheme();
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [report, setReport] = useState<{ report: string; providerUsed: string } | null>(null);
  const [genReport, setGenReport] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (r = range) => {
    setRefreshing(true);
    setError(null);
    try {
      const res = await apiRequest<AnalyticsPayload>(`/analytics?range=${r}`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load analytics.');
    } finally {
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => {
    loadAnalytics(range);
  }, [range, dataVersion, loadAnalytics]);

  useFocusEffect(
    useCallback(() => {
      loadAnalytics(range);
    }, [range, loadAnalytics])
  );

  const handleReport = async () => {
    setGenReport(true);
    setError(null);
    try {
      const res = await apiRequest<{ report: string; providerUsed: string }>(
        '/analytics/weekly-report',
        { method: 'POST' }
      );
      setReport(res);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to generate report.');
    } finally {
      setGenReport(false);
    }
  };

  return (
    <ScreenShell
      title="Analytics"
      subtitle="Calorie, macro & weight trends from your database logs"
      refreshing={refreshing}
      onRefresh={() => loadAnalytics(range)}
    >
      <ChoiceChips
        value={range}
        onChange={setRange}
        options={[
          { value: '7d', label: 'Last 7 Days' },
          { value: '30d', label: 'Last 30 Days' },
        ]}
      />

      {error ? <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text> : null}

      {data ? (
        <>
          <View style={styles.grid}>
            {[
              { label: 'Avg Calories', val: `${data.averages.calories} kcal` },
              { label: 'Avg Protein', val: `${data.averages.protein} g` },
              { label: 'Consistency', val: `${data.goalStats.consistencyPct}%` },
              {
                label: 'vs Prev Period',
                val:
                  data.comparison.previousActiveDaysCount > 0
                    ? `${data.comparison.caloriesDelta >= 0 ? '+' : ''}${data.comparison.caloriesDelta} kcal`
                    : '—',
              },
            ].map((s) => (
              <View
                key={s.label}
                style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>{s.label}</Text>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 4 }}>
                  {s.val}
                </Text>
              </View>
            ))}
          </View>

          {/* AI Weekly Report */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.primary },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
                AI Weekly Report
              </Text>
              <Pressable
                onPress={handleReport}
                disabled={genReport}
                style={[styles.pillBtn, { backgroundColor: colors.primary }]}
              >
                {genReport ? (
                  <ActivityIndicator size="small" color={colors.primaryText} />
                ) : (
                  <>
                    <Sparkles size={14} color={colors.primaryText} />
                    <Text style={{ color: colors.primaryText, fontSize: 12, fontWeight: '800' }}>
                      Generate
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
            {report ? (
              <>
                <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>
                  {report.report}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 10 }}>
                  Generated by {report.providerUsed.toUpperCase()}
                </Text>
              </>
            ) : (
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                Tap Generate for an AI summary based strictly on your 7-day analytics.
              </Text>
            )}
          </View>

          {/* Calorie Bar Chart */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
              Daily Calories (Target: {data.targets.caloriesTarget} kcal)
            </Text>
            <SimpleBarChart
              data={data.dailySeries.map((d) => ({ label: d.label, value: d.calories }))}
              targetValue={data.targets.caloriesTarget}
            />
          </View>

          {/* Macro Distribution */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
              Macro Calorie Split
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              {data.macroDistribution.map((m) => (
                <View key={m.name} style={{ alignItems: 'center' }}>
                  <Text style={{ color: colors.primary, fontSize: 18, fontWeight: '800' }}>
                    {m.percentage}%
                  </Text>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>
                    {m.name}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>{m.grams}g</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Protein Trend */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
              Protein Trend (g)
            </Text>
            <SimpleLineChart
              data={data.dailySeries.map((d) => ({ label: d.label, value: d.protein }))}
              color={colors.emerald}
            />
          </View>

          {/* Weight Progression */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
              Weight Progression (kg)
            </Text>
            <SimpleLineChart
              data={data.weightProgression.map((w) => ({
                label: w.label,
                value: w.weightKg,
              }))}
              color={colors.primary}
            />
          </View>
        </>
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: { width: '48.5%', borderWidth: 1, borderRadius: 16, padding: 14 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});
