import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { apiRequest, getStoredToken, setStoredToken } from '@/lib/api';
import type { DailyGoal, UserProfile } from '@/lib/types';

const BIOMETRIC_PREF_KEY = 'macromate_biometric_lock_enabled';

interface AuthContextValue {
  user: UserProfile | null;
  dailyGoal: DailyGoal | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  dataVersion: number;
  notifyDataChanged: () => void;
  biometricEnabled: boolean;
  biometricLocked: boolean;
  setBiometricEnabled: (enabled: boolean) => Promise<boolean>;
  unlockWithBiometrics: () => Promise<boolean>;
  login: (email: string, password: string) => Promise<{ user: UserProfile; dailyGoal: DailyGoal | null }>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    timezone: string;
  }) => Promise<{ user: UserProfile; dailyGoal: DailyGoal | null }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setAuthState: (user: UserProfile, dailyGoal: DailyGoal | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dailyGoal, setDailyGoal] = useState<DailyGoal | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dataVersion, setDataVersion] = useState(0);

  const [biometricEnabled, setBiometricEnabledState] = useState(false);
  const [biometricLocked, setBiometricLocked] = useState(false);
  const appStateRef = useRef<string>(AppState.currentState || 'active');
  const authPromptInFlightRef = useRef(false);

  const notifyDataChanged = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const unlockWithBiometrics = useCallback(async () => {
    if (authPromptInFlightRef.current) return false;
    authPromptInFlightRef.current = true;
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock MacroMate AI',
        fallbackLabel: 'Use Device Passcode',
        cancelLabel: 'Cancel',
      });
      if (result.success) {
        setBiometricLocked(false);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      authPromptInFlightRef.current = false;
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const [token, bioPref] = await Promise.all([
      getStoredToken(),
      SecureStore.getItemAsync(BIOMETRIC_PREF_KEY).catch(() => null),
    ]);

    const bioOn = bioPref === 'true';
    setBiometricEnabledState(bioOn);

    if (!token) {
      setUser(null);
      setDailyGoal(null);
      setBiometricLocked(false);
      setIsLoading(false);
      return;
    }

    if (bioOn) {
      setBiometricLocked(true);
    }

    try {
      const data = await apiRequest<{ user: UserProfile; dailyGoal: DailyGoal | null }>(
        '/auth/me'
      );
      setUser(data.user);
      setDailyGoal(data.dailyGoal);
    } catch {
      await setStoredToken(null);
      setUser(null);
      setDailyGoal(null);
      setBiometricLocked(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Re-lock when app goes to background and returns
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (
        prev === 'background' &&
        nextState === 'active' &&
        biometricEnabled &&
        user
      ) {
        setBiometricLocked(true);
      }
    });
    return () => sub.remove();
  }, [biometricEnabled, user]);

  const setBiometricEnabled = async (enabled: boolean) => {
    if (enabled) {
      const [hasHardware, isEnrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ]);
      if (!hasHardware || !isEnrolled) {
        return false;
      }
      const verified = await unlockWithBiometrics();
      if (!verified) return false;
      await SecureStore.setItemAsync(BIOMETRIC_PREF_KEY, 'true');
      setBiometricEnabledState(true);
      setBiometricLocked(false);
      return true;
    }

    await SecureStore.setItemAsync(BIOMETRIC_PREF_KEY, 'false');
    setBiometricEnabledState(false);
    setBiometricLocked(false);
    return true;
  };

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{
      token: string;
      user: UserProfile;
      dailyGoal: DailyGoal | null;
    }>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    });
    await setStoredToken(data.token);
    setUser(data.user);
    setDailyGoal(data.dailyGoal);
    setBiometricLocked(false);
    return { user: data.user, dailyGoal: data.dailyGoal };
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    timezone: string;
  }) => {
    const data = await apiRequest<{
      token: string;
      user: UserProfile;
      dailyGoal: DailyGoal | null;
    }>('/auth/register', {
      method: 'POST',
      auth: false,
      body: payload,
    });
    await setStoredToken(data.token);
    setUser(data.user);
    setDailyGoal(data.dailyGoal);
    setBiometricLocked(false);
    return { user: data.user, dailyGoal: data.dailyGoal };
  };

  const logout = async () => {
    try {
      const token = await getStoredToken();
      if (token) {
        await apiRequest('/auth/logout', { method: 'POST' });
      }
    } catch {
      // Clear local session regardless of network failure
    } finally {
      await setStoredToken(null);
      setUser(null);
      setDailyGoal(null);
      setBiometricLocked(false);
    }
  };

  const setAuthState = (nextUser: UserProfile, nextGoal: DailyGoal | null) => {
    setUser(nextUser);
    setDailyGoal(nextGoal);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        dailyGoal,
        isLoading,
        isAuthenticated: Boolean(user),
        dataVersion,
        notifyDataChanged,
        biometricEnabled,
        biometricLocked,
        setBiometricEnabled,
        unlockWithBiometrics,
        login,
        register,
        logout,
        refreshUser,
        setAuthState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
