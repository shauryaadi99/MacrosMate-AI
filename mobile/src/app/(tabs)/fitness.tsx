import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  Activity,
  Droplets,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react-native';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest, ApiClientError } from '@/lib/api';

interface WeightEntry {
  _id: string;
  weightKg: number;
  localDateKey: string;
  note?: string;
}

interface WaterSummary {
  totalMl: number;
  waterTargetMl: number;
  logs: Array<{ _id: string; amountMl: number }>;
}

interface ActivityEntry {
  _id: string;
  activityType: string;
  title?: string;
  durationMin: number;
  distanceKm?: number | null;
  caloriesBurned: number;
  localDateKey: string;
}

export default function FitnessScreen() {
  const { dataVersion, notifyDataChanged } = useAuth();
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [water, setWater] = useState<WaterSummary | null>(null);
  const [weightLogs, setWeightLogs] = useState<WeightEntry[]>([]);
  const [weightInput, setWeightInput] = useState('');
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [actType, setActType] = useState('walking');
  const [durationMin, setDurationMin] = useState('30');
  const [caloriesBurned, setCaloriesBurned] = useState('');
  const [subtractExercise, setSubtractExercise] = useState(false);

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [wRes, wtRes, actRes, setRes] = await Promise.all([
        apiRequest<WaterSummary>('/water'),
        apiRequest<{ logs: WeightEntry[] }>('/weight'),
        apiRequest<{ logs: ActivityEntry[] }>('/activities'),
        apiRequest<{ settings: { subtractExerciseCalories: boolean } }>('/settings'),
      ]);
      setWater(wRes);
      setWeightLogs(wtRes.logs);
      setActivities(actRes.logs);
      setSubtractExercise(Boolean(setRes.settings?.subtractExerciseCalories));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load trackers.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll, dataVersion]);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const addWater = async (amountMl: number) => {
    await apiRequest('/water', { method: 'POST', body: { amountMl } });
    notifyDataChanged();
    await loadAll();
  };

  const addWeight = async () => {
    if (!weightInput) return;
    await apiRequest('/weight', {
      method: 'POST',
      body: { weightKg: Number(weightInput) },
    });
    setWeightInput('');
    notifyDataChanged();
    await loadAll();
  };

  const addActivity = async () => {
    await apiRequest('/activities', {
      method: 'POST',
      body: {
        activityType: actType,
        durationMin: Number(durationMin) || 30,
        caloriesBurned: caloriesBurned ? Number(caloriesBurned) : 0,
      },
    });
    setCaloriesBurned('');
    notifyDataChanged();
    await loadAll();
  };

  const toggleExercise = async (val: boolean) => {
    setSubtractExercise(val);
    await apiRequest('/settings', {
      method: 'PUT',
      body: { subtractExerciseCalories: val },
    });
    notifyDataChanged();
  };

  return (
    <ScreenShell
      showBack
      title="Fitness Tracking"
      subtitle="Water intake, daily weight & workout history"
      refreshing={refreshing}
      onRefresh={loadAll}
    >
      {error ? <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text> : null}

      {/* Water */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.rowIcon}>
          <Droplets size={18} color={colors.primary} />
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>Water Tracker</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <ProgressRing
            value={water?.totalMl ?? 0}
            max={water?.waterTargetMl ?? 2500}
            size={104}
            strokeWidth={9}
          >
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>
              {water?.totalMl ?? 0}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 10 }}>
              / {water?.waterTargetMl ?? 2500} ml
            </Text>
          </ProgressRing>
          <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {[250, 500, 750].map((ml) => (
              <Pressable
                key={ml}
                onPress={() => addWater(ml)}
                style={[styles.chipBtn, { backgroundColor: colors.cardMuted, borderColor: colors.border }]}
              >
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>
                  +{ml} ml
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      {/* Weight */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.rowIcon}>
          <Scale size={18} color={colors.primary} />
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>Weight Tracker</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={weightInput}
            onChangeText={setWeightInput}
            keyboardType="decimal-pad"
            placeholder="Weight (kg)"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
            ]}
          />
          <Pressable
            onPress={addWeight}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Plus size={16} color={colors.primaryText} />
            <Text style={{ color: colors.primaryText, fontWeight: '800', fontSize: 13 }}>
              Log
            </Text>
          </Pressable>
        </View>
        {weightLogs.slice(0, 6).map((w) => (
          <View key={w._id} style={[styles.listRow, { borderTopColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>
              {w.weightKg} kg{' '}
              <Text style={{ color: colors.textMuted, fontWeight: '400', fontSize: 12 }}>
                • {w.localDateKey}
              </Text>
            </Text>
            <Pressable
              onPress={async () => {
                await apiRequest(`/weight/${w._id}`, { method: 'DELETE' });
                await loadAll();
              }}
            >
              <Trash2 size={15} color={colors.danger} />
            </Pressable>
          </View>
        ))}
      </View>

      {/* Activity */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.rowIcon}>
          <Activity size={18} color={colors.primary} />
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>
            Activity & Workouts
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, flex: 1, paddingRight: 8 }}>
            Add burned calories to daily food budget
          </Text>
          <Switch
            value={subtractExercise}
            onValueChange={toggleExercise}
            trackColor={{ true: colors.primary, false: colors.cardMuted }}
          />
        </View>

        <ChoiceChips
          value={actType}
          onChange={setActType}
          options={[
            { value: 'walking', label: 'Walk' },
            { value: 'running', label: 'Run' },
            { value: 'cycling', label: 'Cycle' },
            { value: 'gym', label: 'Gym' },
            { value: 'yoga', label: 'Yoga' },
          ]}
        />

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={durationMin}
            onChangeText={setDurationMin}
            keyboardType="numeric"
            placeholder="Min"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
            ]}
          />
          <TextInput
            value={caloriesBurned}
            onChangeText={setCaloriesBurned}
            keyboardType="numeric"
            placeholder="kcal (optional)"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              { flex: 1, color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
            ]}
          />
          <Pressable
            onPress={addActivity}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: colors.primaryText, fontWeight: '800', fontSize: 13 }}>
              Add
            </Text>
          </Pressable>
        </View>

        {activities.slice(0, 6).map((a) => (
          <View key={a._id} style={[styles.listRow, { borderTopColor: colors.border }]}>
            <Text style={{ color: colors.text, fontSize: 13 }}>
              <Text style={{ fontWeight: '700', textTransform: 'capitalize' }}>
                {a.activityType}
              </Text>{' '}
              • {a.durationMin}m {a.caloriesBurned > 0 ? `• ${a.caloriesBurned} kcal` : ''}
            </Text>
            <Pressable
              onPress={async () => {
                await apiRequest(`/activities/${a._id}`, { method: 'DELETE' });
                await loadAll();
              }}
            >
              <Trash2 size={15} color={colors.danger} />
            </Pressable>
          </View>
        ))}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  rowIcon: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, height: 42, fontSize: 13 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    paddingHorizontal: 16,
    height: 42,
    justifyContent: 'center',
  },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingTop: 10,
  },
});
