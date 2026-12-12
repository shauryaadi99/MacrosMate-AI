import React, { useState } from 'react';
import { Link, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArrowRight, Eye, EyeOff, Flame, Lock, Mail, Sparkles } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { ApiClientError } from '@/lib/api';

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const { colors } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await login(email.trim(), password);
      router.replace(res.user.onboardingCompleted ? '/(tabs)' : '/(auth)/onboarding');
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to sign in. Check connection.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenShell centered>
      <View style={styles.centerWrap}>
        {/* Centered Hero Brand Header */}
        <View style={styles.heroHeader}>
          <View style={[styles.logoHalo, { backgroundColor: colors.accentBg }]}>
            <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
              <Flame size={26} color={colors.primaryText} />
            </View>
          </View>
          <Text style={[styles.brandName, { color: colors.text }]}>
            MacroMate <Text style={{ color: colors.primary }}>AI</Text>
          </Text>
          <Text style={[styles.tagline, { color: colors.textMuted }]}>
            Eat smart. Track better. Get stronger.
          </Text>
          <View style={styles.pillRow}>
            {['AI Food Scan', 'Live Macros', 'Smart Coach'].map((tag) => (
              <View
                key={tag}
                style={[
                  styles.featurePill,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Sparkles size={10} color={colors.primary} />
                <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '600' }}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Sign In Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={{ gap: 4 }}>
            <Text style={[styles.heading, { color: colors.text }]}>Welcome back</Text>
            <Text style={[styles.sub, { color: colors.textMuted }]}>
              Sign in to sync your meals, macros, and AI coach.
            </Text>
          </View>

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
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                style={[styles.inputInner, { color: colors.text }]}
              />
              <Pressable
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
              >
                {showPassword ? (
                  <EyeOff size={17} color={colors.textMuted} />
                ) : (
                  <Eye size={17} color={colors.textMuted} />
                )}
              </Pressable>
            </View>
          </View>

          <Pressable
            onPress={handleLogin}
            disabled={submitting}
            style={[
              styles.btn,
              { backgroundColor: colors.primary, opacity: submitting ? 0.7 : 1 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <>
                <Text style={[styles.btnText, { color: colors.primaryText }]}>Sign In</Text>
                <ArrowRight size={17} color={colors.primaryText} />
              </>
            )}
          </Pressable>

          <View style={styles.linkRow}>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>
              New to MacroMate AI?{' '}
            </Text>
            <Link href="/(auth)/register" asChild>
              <Pressable>
                <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>
                  Create account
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
    gap: 20,
  },
  heroHeader: {
    alignItems: 'center',
    gap: 8,
  },
  logoHalo: {
    padding: 8,
    borderRadius: 24,
  },
  logoBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  tagline: { fontSize: 13 },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  featurePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 22,
    gap: 15,
  },
  heading: { fontSize: 21, fontWeight: '800' },
  sub: { fontSize: 13, lineHeight: 18 },
  errBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    height: 48,
  },
  inputInner: {
    flex: 1,
    fontSize: 14,
    height: '100%',
  },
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
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 2,
  },
});
