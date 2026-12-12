import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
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
import type {
  ActivityLevel,
  DailyGoal,
  DietaryPreference,
  FitnessGoal,
  Gender,
  UserProfile,
} from '@/lib/types';

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, setAuthState } = useAuth();
  const { colors } = useTheme();

  const [name, setName] = useState(user?.name || '');
  const [age, setAge] = useState('25');
  const [heightCm, setHeightCm] = useState('172');
  const [currentWeightKg, setCurrentWeightKg] = useState('72');
  const [targetWeightKg, setTargetWeightKg] = useState('68');
  const [gender, setGender] = useState<Gender>('prefer_not_to_say');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [fitnessGoal, setFitnessGoal] = useState<FitnessGoal>('weight_loss');
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>('non_vegetarian');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [goalResult, setGoalResult] = useState<DailyGoal | null>(null);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user]);

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const data = await apiRequest<{ user: UserProfile; dailyGoal: DailyGoal }>(
        '/users/onboarding',
        {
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
            timezone: user?.timezone || 'UTC',
          },
        }
      );
      setAuthState(data.user, data.dailyGoal);
      setGoalResult(data.dailyGoal);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.errors?.[0]?.message || err.message
          : 'Failed to save onboarding details.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (goalResult) {
    return (
      <ScreenShell
        title="Your Targets Are Ready"
        subtitle="Calculated from your biometrics and fitness goal."
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.primary },
          ]}
        >
          <View style={styles.grid}>
            {[
              { label: 'Daily Calories', val: `${goalResult.caloriesTarget} kcal` },
              { label: 'Protein', val: `${goalResult.proteinTargetG} g` },
              { label: 'Carbs', val: `${goalResult.carbsTargetG} g` },
              { label: 'Fat', val: `${goalResult.fatTargetG} g` },
            ].map((item) => (
              <View
                key={item.label}
                style={[styles.statBox, { backgroundColor: colors.cardMuted }]}
              >
                <Text style={{ color: colors.textMuted, fontSize: 11 }}>{item.label}</Text>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginTop: 4 }}>
                  {item.val}
                </Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={() => router.replace('/(tabs)')}
            style={[styles.btn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.btnText, { color: colors.primaryText }]}>
              Go to Dashboard
            </Text>
          </Pressable>
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell
      title="Personalize Your Plan"
      subtitle="Tell us your goals to compute daily calories, macros, and hydration."
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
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

        <View style={styles.row2}>
          <View style={styles.halfField}>
            <Text style={[styles.label, { color: colors.text }]}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            />
          </View>
          <View style={styles.halfField}>
            <Text style={[styles.label, { color: colors.text }]}>Age</Text>
            <TextInput
              value={age}
              onChangeText={setAge}
              keyboardType="numeric"
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            />
          </View>
        </View>

        <View style={styles.row2}>
          <View style={styles.halfField}>
            <Text style={[styles.label, { color: colors.text }]}>Height (cm)</Text>
            <TextInput
              value={heightCm}
              onChangeText={setHeightCm}
              keyboardType="decimal-pad"
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            />
          </View>
          <View style={styles.halfField}>
            <Text style={[styles.label, { color: colors.text }]}>Current Wt (kg)</Text>
            <TextInput
              value={currentWeightKg}
              onChangeText={setCurrentWeightKg}
              keyboardType="decimal-pad"
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Target Weight (kg)</Text>
          <TextInput
            value={targetWeightKg}
            onChangeText={setTargetWeightKg}
            keyboardType="decimal-pad"
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
            ]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Gender (optional)</Text>
          <ChoiceChips
            value={gender}
            onChange={setGender}
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'other', label: 'Other' },
              { value: 'prefer_not_to_say', label: 'Skip' },
            ]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Fitness Goal</Text>
          <ChoiceChips
            value={fitnessGoal}
            onChange={setFitnessGoal}
            options={[
              { value: 'weight_loss', label: 'Weight Loss' },
              { value: 'maintenance', label: 'Maintenance' },
              { value: 'muscle_gain', label: 'Muscle Gain' },
            ]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Activity Level</Text>
          <ChoiceChips
            value={activityLevel}
            onChange={setActivityLevel}
            options={[
              { value: 'sedentary', label: 'Sedentary' },
              { value: 'light', label: 'Light' },
              { value: 'moderate', label: 'Moderate' },
              { value: 'active', label: 'Active' },
              { value: 'very_active', label: 'Very Active' },
            ]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Dietary Preference</Text>
          <ChoiceChips
            value={dietaryPreference}
            onChange={setDietaryPreference}
            options={[
              { value: 'non_vegetarian', label: 'Non-Veg' },
              { value: 'vegetarian', label: 'Vegetarian' },
              { value: 'eggetarian', label: 'Eggetarian' },
              { value: 'vegan', label: 'Vegan' },
              { value: 'pescatarian', label: 'Pescatarian' },
            ]}
          />
        </View>

        <Pressable
          onPress={handleSubmit}
          disabled={submitting}
          style={[styles.btn, { backgroundColor: colors.primary }]}
        >
          {submitting ? (
            <ActivityIndicator color={colors.primaryText} />
          ) : (
            <Text style={[styles.btnText, { color: colors.primaryText }]}>
              Calculate My Targets
            </Text>
          )}
        </Pressable>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 18, gap: 14 },
  errBox: { borderWidth: 1, borderRadius: 12, padding: 12 },
  row2: { flexDirection: 'row', gap: 10 },
  halfField: { flex: 1, gap: 6 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: { width: '48%', borderRadius: 14, padding: 12 },
  btn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnText: { fontSize: 15, fontWeight: '700' },
});
