import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius } from '../theme/tokens';

interface ProgressBarProps {
  /** Valor entre 0 e 1 */
  progress: number;
  color?: string;
  height?: number;
}

export function ProgressBar({
  progress,
  color = colors.success,
  height = 10,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(1, progress));

  return (
    <View style={[styles.track, { height }]}>
      <View
        style={[
          styles.fill,
          {
            width: `${clamped * 100}%`,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
  },
});