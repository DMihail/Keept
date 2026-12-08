/** @format */

import { StyleSheet } from 'react-native';

import { createStylesHook } from '@/hooks/createStylesHook';
import { spacing } from '@/theme';
import type { Theme } from '@/theme/types';

export const createTrackedAppsStyles = ({ presets }: Theme) => {
  const { layoutPresets, textPresets } = presets;

  return StyleSheet.create({
    screen: layoutPresets.screen,
    content: {
      flex: 1,
      minHeight: 0,
      position: 'relative',
    },
    scrollContent: {
      ...layoutPresets.scrollContent(spacing.md),
      paddingHorizontal: 0,
      paddingBottom: spacing.xxxl,
    },
    list: {
      flex: 1,
    },
    listRows: {
      gap: 0,
    },
    emptyText: {
      ...textPresets.empty,
      paddingVertical: spacing.xl,
    },
  });
};

export const useTrackedAppsStyles = createStylesHook(createTrackedAppsStyles);
