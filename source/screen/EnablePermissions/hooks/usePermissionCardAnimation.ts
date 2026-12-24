/** @format */

import { useEffect } from 'react';

import {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { PermissionId, PermissionStatus } from '@/domain/permissions';
import { PERMISSION_CARD_ANIMATION_MS } from '@/utils/layoutAnimation';

const cardTiming = (easing: (value: number) => number) =>
  ({
    duration: PERMISSION_CARD_ANIMATION_MS,
    easing,
  }) as const;

/** Drives granted/pending transition styles on the permission card (UI thread). */
export const usePermissionCardAnimation = (permissionId: PermissionId, status: PermissionStatus) => {
  const isGranted = status === 'granted';
  const progress = useSharedValue(isGranted ? 1 : 0);

  useEffect(() => {
    cancelAnimation(progress);

    if (isGranted) {
      progress.set(1);
      return;
    }

    progress.set(withTiming(0, cardTiming(Easing.in(Easing.cubic))));
  }, [isGranted, permissionId, progress]);

  const grantedOverlayStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
  }));

  const pendingIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.45, 1], [1, 0, 0]),
  }));

  const grantedIconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.55, 1], [0, 0, 1]),
  }));

  const badgeStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [
      {
        scale: interpolate(progress.get(), [0, 0.65, 1], [0.4, 1.08, 1]),
      },
    ],
  }));

  const grantButtonStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.35, 1], [1, 0, 0]),
  }));

  return {
    grantedOverlayStyle,
    pendingIconStyle,
    grantedIconStyle,
    badgeStyle,
    grantButtonStyle,
    isGranted,
  };
};
