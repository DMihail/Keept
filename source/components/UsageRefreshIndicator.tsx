/** @format */

import React, { Activity, memo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { createStylesHook } from '@/hooks/createStylesHook';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import { testIds } from '@/testing/testIds';
import type { Theme } from '@/theme/types';

type UsageRefreshIndicatorProps = {
  visible: boolean;
  /** Hides the overlay while a pull-to-refresh spinner is already showing. */
  pulling?: boolean;
  testID?: string;
};

const createUsageRefreshIndicatorStyles = ({ colors }: Theme) =>
  StyleSheet.create({
    overlay: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1,
      backgroundColor: colors.background,
    },
  });

const useUsageRefreshIndicatorStyles = createStylesHook(createUsageRefreshIndicatorStyles);

export const UsageRefreshIndicator = memo(({ visible, pulling = false, testID }: UsageRefreshIndicatorProps) => {
  const styles = useUsageRefreshIndicatorStyles();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const show = visible && !pulling;

  return (
    <Activity mode={show ? 'visible' : 'hidden'}>
      <View style={styles.overlay} pointerEvents="none">
        <ActivityIndicator
          size="large"
          color={colors.accent}
          accessibilityLabel={t('common.updatingUsage')}
          testID={testID ?? testIds.app.usageLoader}
        />
      </View>
    </Activity>
  );
});

UsageRefreshIndicator.displayName = 'UsageRefreshIndicator';
