'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '@/lib/api';
import type { DailyGoal, UserProfile } from '@/lib/types';

interface AuthContextValue {
  user: UserProfile | null;
  dailyGoal: DailyGoal | null;
  isLoading: boolean;
  isAuthenticated: boolean;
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

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setDailyGoal(null);
      setIsLoading(false);
      return;
    }

    try {
      const data = await apiRequest<{ user: UserProfile; dailyGoal: DailyGoal | null }>(
        '/auth/me'
      );
      setUser(data.user);
      setDailyGoal(data.dailyGoal);
    } catch {
      setStoredToken(null);
      setUser(null);
      setDailyGoal(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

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
    setStoredToken(data.token);
    setUser(data.user);
    setDailyGoal(data.dailyGoal);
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
    setStoredToken(data.token);
    setUser(data.user);
    setDailyGoal(data.dailyGoal);
    return { user: data.user, dailyGoal: data.dailyGoal };
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await apiRequest('/auth/logout', { method: 'POST' });
      }
    } catch {
      // Clear local session regardless of network failure
    } finally {
      setStoredToken(null);
      setUser(null);
      setDailyGoal(null);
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
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
