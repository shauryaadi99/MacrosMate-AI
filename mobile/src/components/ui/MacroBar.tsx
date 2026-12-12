import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/context/ThemeContext';

export function MacroBar({
  label,
  consumed,
  target,
  unit = 'g',
  color,
}: {
  label: string;
  consumed: number;
  target: number;
  unit?: string;
  color?: string;
}) {
  const { colors } = useTheme();
  const pct = Math.min(100, Math.round((consumed / Math.max(1, target)) * 100));

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          <Text style={{ color: colors.text, fontWeight: '700' }}>{consumed}</Text> / {target}{' '}
          {unit} ({pct}%)
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.cardMuted }]}>
        <View
          style={[
            styles.fill,
            {
              width: `${pct}%`,
              backgroundColor: color || colors.primary,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  label: { fontSize: 13, fontWeight: '600' },
  meta: { fontSize: 12 },
  track: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
});
