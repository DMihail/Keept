/** @format */

import React, { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CheckIcon } from '@/assets/svg/EnablePermissions';
import { getManageAppKey } from '@/domain/appKey';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/i18n';
import { testIds } from '@/testing/testIds';

import { useManageAppsStyles } from '../styles';
import type { ManageApp } from '../types';
import { isSameManageAppForDisplay } from '../utils/areManageAppListsEqual';

import { AppIcon } from '@/components';

type ManageAppListItemProps = {
  app: ManageApp;
  isSelected: boolean;
  onToggle: (app: ManageApp) => void;
};

export const ManageAppListItem = memo(({ app, isSelected, onToggle }: ManageAppListItemProps) => {
  const styles = useManageAppsStyles();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { appName, appImage, categoryLabel } = app;
  const appKey = getManageAppKey(app);

  return (
    <Pressable
      testID={testIds.manageApps.appRow(appKey)}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={t('manageApps.appRowA11y', { appName, category: categoryLabel })}
      style={styles.appItem}
      onPress={() => onToggle(app)}
    >
      <AppIcon
        appName={appName}
        appImage={appImage}
        size="sm"
        boxStyle={styles.appIconBox}
        imageStyle={styles.appIcon}
        fallbackStyle={styles.appIconFallback}
      />

      <View style={styles.appInfo}>
        <Text style={styles.appName} numberOfLines={1}>
          {appName}
        </Text>
        <Text style={styles.appCategory} numberOfLines={1}>
          {categoryLabel}
        </Text>
      </View>

      <View
        testID={testIds.manageApps.appSelectionControl(appKey)}
        style={[styles.selectionControl, isSelected && styles.selectionControlSelected]}
      >
        {isSelected ? <CheckIcon stroke={colors.onPrimary} /> : null}
      </View>
    </Pressable>
  );
}, areManageAppListItemPropsEqual);

function areManageAppListItemPropsEqual(previous: ManageAppListItemProps, next: ManageAppListItemProps): boolean {
  return (
    previous.isSelected === next.isSelected &&
    isSameManageAppForDisplay(previous.app, next.app) &&
    previous.onToggle === next.onToggle
  );
}
