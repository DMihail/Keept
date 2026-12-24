/** @format */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { ColorSchemeName } from 'react-native';
import { Easing, useAnimatedReaction, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ThemeShell } from '@/hooks/useTheme';
import { suppressLayoutAnimation } from '@/utils/layoutAnimation';

import { createTheme } from './createTheme';
import { areColorPalettesEqual, interpolateColorPalette } from './interpolateColorPalette';
import type { ColorPalette, Theme, ThemePreference } from './types';

const THEME_TRANSITION_MS = 380;
/** Discrete blend steps (~10) instead of a JS setState every animation frame. */
const THEME_BLEND_STEPS = 10;

type ThemeTransitionResult = {
  colors: ColorPalette;
  shell: ThemeShell;
  isTransitioning: boolean;
};

const toShell = (theme: Theme): ThemeShell => ({
  presets: theme.presets,
  colorScheme: theme.colorScheme,
  isDark: theme.isDark,
  preference: theme.preference,
});

export const useThemeTransition = (
  preference: ThemePreference,
  systemScheme: ColorSchemeName | null | undefined,
): ThemeTransitionResult => {
  const targetTheme = useMemo(() => createTheme(preference, systemScheme), [preference, systemScheme]);
  const [displayColors, setDisplayColors] = useState(targetTheme.colors);
  const [displayShell, setDisplayShell] = useState<ThemeShell>(() => toShell(targetTheme));
  const [isTransitioning, setIsTransitioning] = useState(false);
  const displayColorsRef = useRef(targetTheme.colors);
  const fromColorsRef = useRef(targetTheme.colors);
  const targetThemeRef = useRef(targetTheme);
  const lastAppliedStepRef = useRef(THEME_BLEND_STEPS);
  const progress = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  const hasMountedRef = useRef(false);

  useLayoutEffect(() => {
    targetThemeRef.current = targetTheme;
  }, [targetTheme]);

  const finishTransition = useCallback(() => {
    const nextTheme = targetThemeRef.current;
    displayColorsRef.current = nextTheme.colors;
    fromColorsRef.current = nextTheme.colors;
    lastAppliedStepRef.current = THEME_BLEND_STEPS;
    setDisplayColors(nextTheme.colors);
    setDisplayShell(toShell(nextTheme));
    setIsTransitioning(false);
  }, []);

  const applyBlendedColors = useCallback((progressValue: number) => {
    if (progressValue <= 0) {
      return;
    }

    const step = Math.min(THEME_BLEND_STEPS, Math.round(progressValue * THEME_BLEND_STEPS));
    if (step === lastAppliedStepRef.current) {
      return;
    }

    lastAppliedStepRef.current = step;
    const steppedProgress = step / THEME_BLEND_STEPS;
    const nextColors = interpolateColorPalette(fromColorsRef.current, targetThemeRef.current.colors, steppedProgress);
    displayColorsRef.current = nextColors;
    setDisplayColors(nextColors);
  }, []);

  useAnimatedReaction(
    () => progress.get(),
    (value, previous) => {
      if (previous === null || value === previous) {
        return;
      }

      if (value >= 1) {
        scheduleOnRN(finishTransition);
        return;
      }

      const step = Math.min(THEME_BLEND_STEPS, Math.round(value * THEME_BLEND_STEPS));
      const previousStep = previous <= 0 ? -1 : Math.min(THEME_BLEND_STEPS, Math.round(previous * THEME_BLEND_STEPS));

      if (step === previousStep) {
        return;
      }

      scheduleOnRN(applyBlendedColors, value);
    },
  );

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      displayColorsRef.current = targetTheme.colors;
      fromColorsRef.current = targetTheme.colors;
      lastAppliedStepRef.current = THEME_BLEND_STEPS;
      setDisplayColors(targetTheme.colors);
      setDisplayShell(toShell(targetTheme));
      return;
    }

    const currentColors = displayColorsRef.current;

    if (areColorPalettesEqual(currentColors, targetTheme.colors)) {
      displayColorsRef.current = targetTheme.colors;
      fromColorsRef.current = targetTheme.colors;
      lastAppliedStepRef.current = THEME_BLEND_STEPS;
      setDisplayColors(targetTheme.colors);
      setDisplayShell(toShell(targetTheme));
      setIsTransitioning(false);
      progress.set(1);
      return;
    }

    suppressLayoutAnimation();
    fromColorsRef.current = currentColors;
    lastAppliedStepRef.current = -1;
    setIsTransitioning(true);
    setDisplayShell((previousShell) => ({
      ...previousShell,
      colorScheme: targetTheme.colorScheme,
      isDark: targetTheme.isDark,
      preference: targetTheme.preference,
      presets: {
        ...previousShell.presets,
        switchTrackColors: targetTheme.presets.switchTrackColors,
        switchThumbColor: targetTheme.presets.switchThumbColor,
      },
    }));

    if (reduceMotion) {
      progress.set(1);
      finishTransition();
      return;
    }

    progress.set(0);
    progress.set(
      withTiming(1, {
        duration: THEME_TRANSITION_MS,
        easing: Easing.inOut(Easing.cubic),
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Reanimated shared value ref is stable.
  }, [targetTheme, reduceMotion, finishTransition]);

  return { colors: displayColors, shell: displayShell, isTransitioning };
};
