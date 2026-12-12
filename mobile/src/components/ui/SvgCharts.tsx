import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/context/ThemeContext';

export function SimpleBarChart({
  data,
  targetValue,
  height = 170,
}: {
  data: Array<{ label: string; value: number }>;
  targetValue?: number;
  height?: number;
}) {
  const { colors } = useTheme();
  const width = 310;
  const padBottom = 22;
  const padTop = 10;
  const chartH = height - padBottom - padTop;
  const maxVal = Math.max(
    targetValue || 0,
    ...data.map((d) => d.value),
    100
  );

  const visible = data.slice(-10);
  const slotW = width / Math.max(1, visible.length);
  const barW = Math.max(8, Math.min(22, slotW * 0.58));

  const targetY =
    targetValue !== undefined
      ? padTop + chartH * (1 - Math.min(1, targetValue / maxVal))
      : null;

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {targetY !== null ? (
          <Line
            x1={0}
            y1={targetY}
            x2={width}
            y2={targetY}
            stroke={colors.primary}
            strokeWidth={1.2}
            strokeDasharray="4 4"
            opacity={0.7}
          />
        ) : null}

        {visible.map((item, idx) => {
          const barH = Math.max(2, (item.value / maxVal) * chartH);
          const x = idx * slotW + (slotW - barW) / 2;
          const y = padTop + chartH - barH;
          return (
            <React.Fragment key={`${item.label}-${idx}`}>
              <Rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={4}
                fill={colors.primary}
                opacity={item.value > 0 ? 1 : 0.2}
              />
              <SvgText
                x={x + barW / 2}
                y={height - 5}
                fontSize={9}
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {item.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

export function SimpleLineChart({
  data,
  color,
  height = 150,
}: {
  data: Array<{ label: string; value: number }>;
  color?: string;
  height?: number;
}) {
  const { colors } = useTheme();
  const strokeColor = color || colors.primary;
  if (data.length === 0) {
    return (
      <Text style={{ color: colors.textMuted, fontSize: 12, paddingVertical: 16 }}>
        No data points available yet.
      </Text>
    );
  }

  const width = 310;
  const padX = 14;
  const padY = 14;
  const padBottom = 22;
  const chartW = width - padX * 2;
  const chartH = height - padY - padBottom;

  const vals = data.map((d) => d.value);
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const span = Math.max(1, maxVal - minVal);

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? width / 2
        : padX + (idx / (data.length - 1)) * chartW;
    const y = padY + chartH * (1 - (d.value - minVal) / span);
    return { x, y, label: d.label };
  });

  const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <View style={styles.wrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {points.length > 1 ? (
          <Polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth={2.5}
            points={polyPoints}
          />
        ) : null}
        {points.map((p, idx) => (
          <React.Fragment key={`${p.label}-${idx}`}>
            <Circle cx={p.x} cy={p.y} r={3.5} fill={strokeColor} />
            {idx === 0 || idx === points.length - 1 || points.length <= 7 ? (
              <SvgText
                x={p.x}
                y={height - 5}
                fontSize={9}
                fill={colors.textMuted}
                textAnchor="middle"
              >
                {p.label}
              </SvgText>
            ) : null}
          </React.Fragment>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
  },
});
