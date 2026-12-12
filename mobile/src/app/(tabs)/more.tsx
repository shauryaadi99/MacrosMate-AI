import React from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Activity, Bot, ChevronRight, LogOut, Settings } from 'lucide-react-native';
import { ScreenShell } from '@/components/ui/ScreenShell';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

export default function MoreScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { colors } = useTheme();

  const items = [
    {
      title: 'Fitness Tracking',
      desc: 'Weight logs, water tracker & workout sessions',
      route: '/(tabs)/fitness' as const,
      Icon: Activity,
    },
    {
      title: 'AI Nutrition Assistant',
      desc: 'Chat coach grounded in your real nutrition logs',
      route: '/(tabs)/assistant' as const,
      Icon: Bot,
    },
    {
      title: 'Settings & AI Providers',
      desc: 'Profile, custom macro targets, Gemini/Groq keys, reminders',
      route: '/(tabs)/settings' as const,
      Icon: Settings,
    },
  ];

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <ScreenShell title="More" subtitle={user ? `${user.name} • ${user.email}` : ''}>
      <View style={{ gap: 12 }}>
        {items.map(({ title, desc, route, Icon }) => (
          <Pressable
            key={title}
            onPress={() => router.push(route)}
            style={[
              styles.rowCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: colors.accentBg }]}>
              <Icon size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
                {title}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                {desc}
              </Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Pressable>
        ))}

        <Pressable
          onPress={handleLogout}
          style={[
            styles.logoutBtn,
            { backgroundColor: colors.dangerBg, borderColor: colors.danger },
          ]}
        >
          <LogOut size={16} color={colors.danger} />
          <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '700' }}>
            Sign Out
          </Text>
        </Pressable>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 15,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 8,
  },
});
