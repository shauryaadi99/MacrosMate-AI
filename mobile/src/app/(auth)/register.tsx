import React, { useEffect, useState } from 'react';
import { Link, useRouter } from 'expo-router';
import * as Localization from 'expo-localization';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowRight, Eye, EyeOff, Flame, Globe, Lock, Mail, User } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { ApiClientError } from '@/lib/api';

export default function RegisterScreen() {
  const router = useRouter();
  const { register } = useAuth();
  const { colors } = useTheme();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [timezone, setTimezone] = useState('UTC');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const tz =
        Localization.getCalendars?.()?.[0]?.timeZone ||
        Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) setTimezone(tz);
    } catch {
      // Fallback to UTC
    }
  }, []);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || password.length < 8) {
      setError('Enter your name, valid email, and a password of at least 8 characters.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        timezone,
      });
      router.replace('/(auth)/onboarding');
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.errors?.[0]?.message || err.message
          : 'Registration failed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenShell centered>
      <View style={styles.centerWrap}>
        <View style={styles.heroHeader}>
          <View style={[styles.logoHalo, { backgroundColor: colors.accentBg }]}>
            <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
              <Flame size={24} color={colors.primaryText} />
            </View>
          </View>
          <Text style={[styles.brandName, { color: colors.text }]}>
            Create Account
          </Text>
          <Text style={[styles.tagline, { color: colors.textMuted }]}>
            Start tracking calories, macros, and workouts on mobile.
          </Text>
        </View>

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

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Full Name</Text>
            <View
              style={[
                styles.inputShell,
                { borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            >
              <User size={16} color={colors.textMuted} />
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Shaurya Verma"
                placeholderTextColor={colors.textMuted}
                style={[styles.inputInner, { color: colors.text }]}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Email</Text>
            <View
              style={[
                styles.inputShell,
                { borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            >
              <Mail size={16} color={colors.textMuted} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                style={[styles.inputInner, { color: colors.text }]}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Password</Text>
            <View
              style={[
                styles.inputShell,
                { borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            >
              <Lock size={16} color={colors.textMuted} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                placeholder="At least 8 characters"
                placeholderTextColor={colors.textMuted}
                style={[styles.inputInner, { color: colors.text }]}
              />
              <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                {showPassword ? (
                  <EyeOff size={17} color={colors.textMuted} />
                ) : (
                  <Eye size={17} color={colors.textMuted} />
                )}
              </Pressable>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Local Timezone</Text>
            <View
              style={[
                styles.inputShell,
                { borderColor: colors.border, backgroundColor: colors.cardMuted },
              ]}
            >
              <Globe size={16} color={colors.textMuted} />
              <TextInput
                value={timezone}
                onChangeText={setTimezone}
                style={[styles.inputInner, { color: colors.text }]}
              />
            </View>
          </View>

          <Pressable
            onPress={handleRegister}
            disabled={submitting}
            style={[styles.btn, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <>
                <Text style={[styles.btnText, { color: colors.primaryText }]}>
                  Continue to Setup
                </Text>
                <ArrowRight size={17} color={colors.primaryText} />
              </>
            )}
          </Pressable>

          <View style={styles.linkRow}>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>
              Already have an account?{' '}
            </Text>
            <Link href="/(auth)/login" asChild>
              <Pressable>
                <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>
                  Sign in
                </Text>
              </Pressable>
            </Link>
          </View>
        </View>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  centerWrap: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: 18,
  },
  heroHeader: {
    alignItems: 'center',
    gap: 8,
  },
  logoHalo: {
    padding: 8,
    borderRadius: 22,
  },
  logoBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 24, fontWeight: '900', letterSpacing: -0.4 },
  tagline: { fontSize: 13, textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: 24, padding: 22, gap: 14 },
  errBox: { borderWidth: 1, borderRadius: 12, padding: 12 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    height: 46,
  },
  inputInner: { flex: 1, fontSize: 14, height: '100%' },
  btn: {
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  btnText: { fontSize: 15, fontWeight: '800' },
  linkRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 2 },
});
