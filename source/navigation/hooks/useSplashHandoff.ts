/** @format */

import { useEffect, useState } from 'react';

import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const SPLASH_FADE_MS = 360;

type SplashHandoffResult = {
  isSplashVisible: boolean;
  splashOverlayStyle: ReturnType<typeof useAnimatedStyle>;
};

/** Keeps splash visible until navigation is ready, then crossfades it out. */
export const useSplashHandoff = (isNavigationReady: boolean): SplashHandoffResult => {
  const isReducedMotion = useReducedMotion();
  const [isFadeComplete, setIsFadeComplete] = useState(false);
  const splashOpacity = useSharedValue(1);
  const isSplashVisible = !isNavigationReady || (!isReducedMotion && !isFadeComplete);

  if (!isNavigationReady && isFadeComplete) {
    setIsFadeComplete(false);
  }

  useEffect(() => {
    if (!isNavigationReady) {
      splashOpacity.set(1);
      return;
    }

    if (isReducedMotion) {
      splashOpacity.set(0);
      return;
    }

    splashOpacity.set(1);
    splashOpacity.set(
      withTiming(0, { duration: SPLASH_FADE_MS }, (finished) => {
        if (finished) {
          scheduleOnRN(setIsFadeComplete, true);
        }
      }),
    );
  }, [isNavigationReady, isReducedMotion, splashOpacity]);

  const splashOverlayStyle = useAnimatedStyle(() => ({
    opacity: isNavigationReady ? splashOpacity.get() : 1,
  }));

  return {
    isSplashVisible,
    splashOverlayStyle,
  };
};
