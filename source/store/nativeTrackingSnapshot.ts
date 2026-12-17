/** @format */

import { syncTrackingConfig } from '@/specs';

import { appLimitsStore } from './appLimitsStore';
import { buildPlatformTrackingSnapshot, platformTrackingSnapshotKey } from './platformTrackingSnapshot';
import { selectedAppsStore } from './selectedAppsStore';
import { createNativeSnapshotSync, createSnapshotSubscription } from './syncNativeSnapshot';

const trackingSnapshotSync = createNativeSnapshotSync({
  build: () => buildPlatformTrackingSnapshot(),
  writeNative: syncTrackingConfig,
  fallbackKey: platformTrackingSnapshotKey,
  errorLabel: 'syncNativeTrackingSnapshot',
});

export const resetNativeTrackingSnapshotSyncForTests = trackingSnapshotSync.resetForTests;
export const syncNativeTrackingSnapshot = trackingSnapshotSync.sync;

/** Subscribes to tracked-app and limit changes and keeps the native snapshot in sync. */
export const startNativeTrackingSnapshotSync = createSnapshotSubscription(syncNativeTrackingSnapshot, () => [
  selectedAppsStore.subscribe((state, previous) => {
    if (state.apps !== previous.apps) {
      syncNativeTrackingSnapshot();
    }
  }),
  appLimitsStore.subscribe((state, previous) => {
    if (state.limitsByAppKey !== previous.limitsByAppKey) {
      syncNativeTrackingSnapshot();
    }
  }),
]);
