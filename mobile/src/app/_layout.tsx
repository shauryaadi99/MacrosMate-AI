import React, { useEffect } from 'react';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Fingerprint, Flame } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';

function BiometricLockScreen() {
  const { colors } = useTheme();
  const { user, unlockWithBiometrics, logout } = useAuth();

  useEffect(() => {
    unlockWithBiometrics();
  }, [unlockWithBiometrics]);

  return (
    <View style={[styles.lockRoot, { backgroundColor: colors.background }]}>
      <View style={[styles.lockCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.badge, { backgroundColor: colors.accentBg }]}>
          <Flame size={26} color={colors.primary} />
        </View>
        <Text style={[styles.lockTitle, { color: colors.text }]}>MacroMate AI Locked</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, textAlign: 'center' }}>
          Verify with fingerprint or device biometrics to continue as {user?.name || 'athlete'}.
        </Text>

        <Pressable
          onPress={unlockWithBiometrics}
          style={[styles.unlockBtn, { backgroundColor: colors.primary }]}
        >
          <Fingerprint size={20} color={colors.primaryText} />
          <Text style={[styles.unlockText, { color: colors.primaryText }]}>
            Unlock with Fingerprint
          </Text>
        </Pressable>

        <Pressable onPress={logout} style={{ paddingVertical: 6 }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600' }}>
            Sign out instead
          </Text>
        </Pressable>
      </View>
      <Text style={[styles.footer, { color: colors.textMuted }]}>
        Built with ❤️ by Shaurya
      </Text>
    </View>
  );
}

function RootNavigator() {
  const { mode } = useTheme();
  const { isAuthenticated, biometricEnabled, biometricLocked } = useAuth();

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {isAuthenticated && biometricEnabled && biometricLocked ? (
        <BiometricLockScreen />
      ) : (
        <Slot />
      )}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  lockRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  lockCard: {
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 14,
  },
  badge: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockTitle: { fontSize: 21, fontWeight: '800' },
  unlockBtn: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
  },
  unlockText: { fontSize: 15, fontWeight: '800' },
  footer: {
    position: 'absolute',
    bottom: 28,
    fontSize: 12,
  },
});
