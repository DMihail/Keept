/** @format */

import React, { Activity, memo } from 'react';
import { View } from 'react-native';

import Animated, { css, useReducedMotion } from 'react-native-reanimated';

import { borderRadius, spacing } from '@/theme';
import { useSystemTheme } from '@/theme/useSystemTheme';

const DEFAULT_DOT_COUNT = 3;
const DOT_PULSE_MIN = 0.35;
const DOT_PULSE_CYCLE_MS = 720;
const DOT_STAGGER_MS = 120;

const pulseKeyframes = css.keyframes({
  '0%': {
    opacity: DOT_PULSE_MIN,
    transform: [{ scale: 0.85 }],
  },
  '50%': {
    opacity: 1,
    transform: [{ scale: 1.15 }],
  },
  '100%': {
    opacity: DOT_PULSE_MIN,
    transform: [{ scale: 0.85 }],
  },
});

const styles = css.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.pill,
  },
  pulse: {
    animationName: pulseKeyframes,
    animationDuration: `${DOT_PULSE_CYCLE_MS}ms`,
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
});

type LoadingDotsProps = {
  dotCount?: number;
};

const pulseDelayStyle = (index: number) => ({
  animationDelay: `${index * DOT_STAGGER_MS}ms` as `${number}ms`,
});

/** Sequential pulsing dots used on the splash screen. */
export const LoadingDots = memo(({ dotCount = DEFAULT_DOT_COUNT }: LoadingDotsProps) => {
  const { colors } = useSystemTheme();
  const isReducedMotion = useReducedMotion();
  const dotStyle = [styles.dot, { backgroundColor: colors.accent }];

  return (
    <View accessible={false}>
      <Activity mode={isReducedMotion ? 'hidden' : 'visible'}>
        <View style={styles.row}>
          {Array.from({ length: dotCount }, (_, index) => (
            <Animated.View key={index} style={[dotStyle, styles.pulse, pulseDelayStyle(index)]} />
          ))}
        </View>
      </Activity>
      <Activity mode={isReducedMotion ? 'visible' : 'hidden'}>
        <View style={styles.row}>
          {Array.from({ length: dotCount }, (_, index) => (
            <View key={index} style={dotStyle} />
          ))}
        </View>
      </Activity>
    </View>
  );
});

LoadingDots.displayName = 'LoadingDots';
