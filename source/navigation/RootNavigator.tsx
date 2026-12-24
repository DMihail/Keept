/** @format */

import React, { type RefObject } from 'react';

import type { LinkingOptions, NavigationContainerRef } from '@react-navigation/native';
import { createStaticNavigation } from '@react-navigation/native';

import { rootLinking } from './linking';
import { createRootStack } from './RootStack';
import type { RootStackParamList } from './types';

type RootStaticNavigation = React.ComponentType<{
  ref?: React.Ref<NavigationContainerRef<RootStackParamList>>;
  linking?: LinkingOptions<RootStackParamList>;
}>;

const ROOT_ROUTES = [
  'Onboarding',
  'EnablePermissions',
  'Dashboard',
  'TrackedApps',
  'Statistics',
  'ManageApps',
  'ConfigureLimits',
  'Settings',
  'LegalDocument',
] as const satisfies readonly (keyof RootStackParamList)[];

const navigationByRoute = Object.fromEntries(
  ROOT_ROUTES.map((route) => [route, createStaticNavigation(createRootStack(route)) as RootStaticNavigation]),
) as Record<keyof RootStackParamList, RootStaticNavigation>;

type RootNavigatorProps = {
  initialRoute: keyof RootStackParamList;
  navigationRef: RefObject<NavigationContainerRef<RootStackParamList> | null>;
};

export const RootNavigator = ({ initialRoute, navigationRef }: RootNavigatorProps) => {
  const Navigation = navigationByRoute[initialRoute];

  return <Navigation ref={navigationRef} linking={rootLinking} />;
};
