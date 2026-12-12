import React, { useCallback, useEffect, useState } from 'react';
import * as Notifications from 'expo-notifications';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Cpu, Fingerprint, Moon, PlugZap, Save, Sun, Trash2 } from 'lucide-react-native';
import { ChoiceChips } from '@/components/ui/ChoiceChips';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { apiRequest, ApiClientError } from '@/lib/api';
import type { DailyGoal } from '@/lib/types';

type Provider = 'gemini' | 'groq';
type AiMode = 'auto' | 'gemini_only' | 'groq_only';

interface ProviderSummary {
  provider: Provider;
  configured: boolean;
  maskedKey: string | null;
  status: string;
  lastError: string | null;
}

export default function SettingsScreen() {
  const {
    user,
    dailyGoal,
    setAuthState,
    notifyDataChanged,
    biometricEnabled,
    setBiometricEnabled,
  } = useAuth();
  const { mode, colors, toggleTheme } = useTheme();

  const [calories, setCalories] = useState(String(dailyGoal?.caloriesTarget ?? 2000));
  const [protein, setProtein] = useState(String(dailyGoal?.proteinTargetG ?? 120));
  const [carbs, setCarbs] = useState(String(dailyGoal?.carbsTargetG ?? 230));
  const [fat, setFat] = useState(String(dailyGoal?.fatTargetG ?? 65));
  const [water, setWater] = useState(String(dailyGoal?.waterTargetMl ?? 2500));

  const [aiMode, setAiMode] = useState<AiMode>('auto');
  const [providers, setProviders] = useState<ProviderSummary[]>([]);
  const [keyInputs, setKeyInputs] = useState<Record<Provider, string>>({
    gemini: '',
    groq: '',
  });
  const [remindersEnabled, setRemindersEnabled] = useState(false);

  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    try {
      const [pRes, sRes] = await Promise.all([
        apiRequest<{ aiMode: AiMode; providers: ProviderSummary[] }>('/ai/providers'),
        apiRequest<{ settings: { mealReminders?: { enabled?: boolean } } }>('/settings'),
      ]);
      setAiMode(pRes.aiMode);
      setProviders(pRes.providers);
      setRemindersEnabled(Boolean(sRes.settings?.mealReminders?.enabled));
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    loadProviders();
  }, [loadProviders]);

  const saveGoals = async () => {
    setBusy('goals');
    setNotice(null);
    setError(null);
    try {
      const res = await apiRequest<{ dailyGoal: DailyGoal }>('/users/goals', {
        method: 'PUT',
        body: {
          caloriesTarget: Number(calories),
          proteinTargetG: Number(protein),
          carbsTargetG: Number(carbs),
          fatTargetG: Number(fat),
          waterTargetMl: Number(water),
        },
      });
      if (user) setAuthState(user, res.dailyGoal);
      notifyDataChanged();
      setNotice('Custom daily macro targets saved.');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save goals.');
    } finally {
      setBusy(null);
    }
  };

  const changeAiMode = async (next: AiMode) => {
    setAiMode(next);
    await apiRequest('/ai/mode', { method: 'PUT', body: { aiMode: next } });
    setNotice(`AI mode set to ${next.replace('_', ' ')}.`);
  };

  const saveProviderKey = async (provider: Provider) => {
    const apiKey = keyInputs[provider].trim();
    if (!apiKey) return;
    setBusy(`save-${provider}`);
    setError(null);
    try {
      await apiRequest(`/ai/providers/${provider}`, {
        method: 'PUT',
        body: { apiKey },
      });
      setKeyInputs((prev) => ({ ...prev, [provider]: '' }));
      await loadProviders();
      setNotice(`${provider.toUpperCase()} API key encrypted and saved.`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save key.');
    } finally {
      setBusy(null);
    }
  };

  const testProvider = async (provider: Provider) => {
    setBusy(`test-${provider}`);
    setError(null);
    try {
      const res = await apiRequest<{ connected: boolean; error?: string }>(
        `/ai/providers/${provider}/test`,
        { method: 'POST', body: {} }
      );
      await loadProviders();
      if (res.connected) {
        setNotice(`${provider.toUpperCase()} connection verified.`);
      } else {
        setError(res.error || `${provider.toUpperCase()} test failed.`);
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Test failed.');
    } finally {
      setBusy(null);
    }
  };

  const deleteProvider = async (provider: Provider) => {
    setBusy(`del-${provider}`);
    await apiRequest(`/ai/providers/${provider}`, { method: 'DELETE' });
    await loadProviders();
    setNotice(`${provider.toUpperCase()} key revoked.`);
    setBusy(null);
  };

  const toggleReminders = async (enabled: boolean) => {
    setRemindersEnabled(enabled);
    if (enabled) {
      const perm = await Notifications.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Notifications', 'Enable notification permission to receive meal reminders.');
      } else {
        await Notifications.cancelAllScheduledNotificationsAsync();
        for (const [label, hour] of [
          ['Breakfast', 8],
          ['Lunch', 13],
          ['Dinner', 20],
        ] as const) {
          await Notifications.scheduleNotificationAsync({
            content: {
              title: `MacroMate AI — ${label} Check-in`,
              body: `Log your ${label.toLowerCase()} to stay on track with your daily macros!`,
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute: 0,
            },
          });
        }
      }
    } else {
      await Notifications.cancelAllScheduledNotificationsAsync();
    }

    await apiRequest('/settings', {
      method: 'PUT',
      body: { mealReminders: { enabled } },
    });
  };

  const handleToggleBiometrics = async (next: boolean) => {
    setNotice(null);
    setError(null);
    const ok = await setBiometricEnabled(next);
    if (!ok) {
      Alert.alert(
        'Fingerprint / Biometrics Unavailable',
        'No fingerprint or face lock is enrolled on this device, or verification was cancelled.'
      );
      return;
    }
    setNotice(next ? 'Fingerprint app lock enabled.' : 'Fingerprint app lock disabled.');
  };

  return (
    <ScreenShell
      showBack
      title="Settings"
      subtitle="Macro targets, security, encrypted AI keys & theme"
    >
      {notice ? (
        <View style={[styles.banner, { backgroundColor: colors.accentBg, borderColor: colors.primary }]}>
          <Text style={{ color: colors.accentText, fontSize: 13 }}>{notice}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={[styles.banner, { backgroundColor: colors.dangerBg, borderColor: colors.danger }]}>
          <Text style={{ color: colors.danger, fontSize: 13 }}>{error}</Text>
        </View>
      ) : null}

      {/* Appearance & Reminders */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.rowBetween}>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>Theme Mode</Text>
          <Pressable
            onPress={toggleTheme}
            style={[styles.themeBtn, { backgroundColor: colors.cardMuted, borderColor: colors.border }]}
          >
            {mode === 'dark' ? (
              <Sun size={16} color={colors.primary} />
            ) : (
              <Moon size={16} color={colors.primary} />
            )}
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
              {mode === 'dark' ? 'Dark' : 'Light'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.rowBetween}>
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
            Daily Meal Reminders (8am, 1pm, 8pm)
          </Text>
          <Switch
            value={remindersEnabled}
            onValueChange={toggleReminders}
            trackColor={{ true: colors.primary, false: colors.cardMuted }}
          />
        </View>

        <View style={styles.rowBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <Fingerprint size={17} color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600' }}>
              Fingerprint / Biometric App Lock
            </Text>
          </View>
          <Switch
            value={biometricEnabled}
            onValueChange={handleToggleBiometrics}
            trackColor={{ true: colors.primary, false: colors.cardMuted }}
          />
        </View>
      </View>

      {/* Custom Targets */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
          Custom Daily Targets
        </Text>
        <View style={styles.grid}>
          {[
            ['Calories (kcal)', calories, setCalories],
            ['Water (ml)', water, setWater],
            ['Protein (g)', protein, setProtein],
            ['Carbs (g)', carbs, setCarbs],
            ['Fat (g)', fat, setFat],
          ].map(([lbl, val, setter]) => (
            <View key={lbl as string} style={styles.halfCell}>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>{lbl as string}</Text>
              <TextInput
                value={val as string}
                onChangeText={setter as (v: string) => void}
                keyboardType="numeric"
                style={[
                  styles.input,
                  { color: colors.text, borderColor: colors.border, backgroundColor: colors.cardMuted },
                ]}
              />
            </View>
          ))}
        </View>
        <Pressable
          onPress={saveGoals}
          disabled={busy === 'goals'}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          {busy === 'goals' ? (
            <ActivityIndicator color={colors.primaryText} />
          ) : (
            <>
              <Save size={15} color={colors.primaryText} />
              <Text style={{ color: colors.primaryText, fontWeight: '800', fontSize: 14 }}>
                Save Targets
              </Text>
            </>
          )}
        </Pressable>
      </View>

      {/* AI Providers */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Cpu size={16} color={colors.primary} />
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
            AI Provider Management
          </Text>
        </View>

        <ChoiceChips
          value={aiMode}
          onChange={changeAiMode}
          options={[
            { value: 'auto', label: 'Auto (Gemini → Groq)' },
            { value: 'gemini_only', label: 'Gemini Only' },
            { value: 'groq_only', label: 'Groq Only' },
          ]}
        />

        {(['gemini', 'groq'] as Provider[]).map((provider) => {
          const info = providers.find((p) => p.provider === provider);
          return (
            <View
              key={provider}
              style={[
                styles.providerBox,
                { backgroundColor: colors.cardMuted, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
                  {provider === 'gemini' ? 'Google Gemini (Primary)' : 'Groq (Fallback)'}
                </Text>
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
                  {info?.status?.toUpperCase() || 'NOT CONFIGURED'}
                </Text>
              </View>

              {info?.maskedKey ? (
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                  Saved key: {info.maskedKey}
                </Text>
              ) : null}

              <TextInput
                value={keyInputs[provider]}
                onChangeText={(v) => setKeyInputs((prev) => ({ ...prev, [provider]: v }))}
                secureTextEntry
                placeholder={`Enter ${provider} API key`}
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  { color: colors.text, borderColor: colors.border, backgroundColor: colors.card },
                ]}
              />

              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Pressable
                  onPress={() => saveProviderKey(provider)}
                  disabled={!keyInputs[provider].trim() || busy !== null}
                  style={[styles.smallBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={{ color: colors.primaryText, fontSize: 12, fontWeight: '800' }}>
                    Save Key
                  </Text>
                </Pressable>

                {info?.configured ? (
                  <>
                    <Pressable
                      onPress={() => testProvider(provider)}
                      disabled={busy !== null}
                      style={[styles.smallBtn, { borderWidth: 1, borderColor: colors.border }]}
                    >
                      <PlugZap size={13} color={colors.text} />
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                        Test
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => deleteProvider(provider)}
                      disabled={busy !== null}
                      style={[styles.smallBtn, { borderWidth: 1, borderColor: colors.danger }]}
                    >
                      <Trash2 size={13} color={colors.danger} />
                      <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>
                        Revoke
                      </Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  banner: { borderWidth: 1, borderRadius: 12, padding: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  halfCell: { width: '48%', gap: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, height: 42, fontSize: 13 },
  primaryBtn: {
    height: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  providerBox: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
});
