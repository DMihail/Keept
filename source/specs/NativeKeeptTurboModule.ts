/**
 * Codegen-only Turbo Module schema (platform-agnostic filename).
 * Runtime uses `NativeKeeptTurboModule.ios.ts` / `NativeKeeptTurboModule.android.ts` via moduleSuffixes.
 */
import { TurboModuleRegistry } from 'react-native';

import type { TurboModule } from 'react-native';
import type { EventEmitter } from 'react-native/Libraries/Types/CodegenTypes';

import type { InstallApp, PackageUsage } from './types';

type PermissionsChangedEventCodegen = Readonly<{
  changedAtMs: number;
}>;

type LocalDayChangedEventCodegen = Readonly<{
  dayKey: string;
  changedAtMs: number;
}>;

type MonitorServiceStateChangedEventCodegen = Readonly<{
  isRunning: boolean;
  changedAtMs: number;
}>;

type TrackedUsagePackageCodegen = Readonly<{
  packageName: string;
  usageMs: number;
}>;

type TrackedUsageChangedEventCodegen = Readonly<{
  changedAtMs: number;
  packages: ReadonlyArray<TrackedUsagePackageCodegen>;
}>;

type MonitorServiceStartResultCodegen = {
  started: boolean;
  reason?: string;
};

export interface Spec extends TurboModule {
  readonly onPermissionsChanged: EventEmitter<PermissionsChangedEventCodegen>;
  readonly onLocalDayChanged: EventEmitter<LocalDayChangedEventCodegen>;
  readonly onMonitorServiceStateChanged: EventEmitter<MonitorServiceStateChangedEventCodegen>;
  readonly onTrackedUsageChanged: EventEmitter<TrackedUsageChangedEventCodegen>;
  checkForPermission(): boolean;
  checkForSystemAlertWindowPermission(): boolean;
  checkForNotificationsPermission(): boolean;
  checkForIgnoreBatteryOptimizationsPermission(): boolean;
  checkForManifestMonitorPermissions(): boolean;
  startMonitorService(): MonitorServiceStartResultCodegen;
  stopMonitorService(): void;
  isMonitorServiceRunning(): boolean;
  requestUsageStatsPermission(): void;
  requestSystemAlertWindowPermission(): void;
  requestNotificationsPermission(): void;
  openNotificationsSettings(): void;
  requestIgnoreBatteryOptimizationsPermission(): void;
  getPackagesUsageToday(packageNames: string[]): Promise<PackageUsage[]>;
  getInstalledApplications(): Promise<InstallApp[]>;
  getAppDisplayName(): string;
  getAppVersion(): string;
  getMmkvEncryptionKey(): string;
  isMmkvEncrypted(): boolean;
  captureMmkvPlaintextBackup(): void;
  markMmkvEncrypted(): void;
  invalidateNativeInstalledAppsCache(): void;
  invalidateNativeUsageCache(): void;
  syncTrackingConfig(snapshotJson: string): void;
  syncMonitoringState(snapshotJson: string): void;
  syncSettingsConfig(snapshotJson: string): void;
  requestScreenTimeAuthorization(): Promise<boolean>;
  presentFamilyActivityPicker(): Promise<InstallApp[]>;
}

// Required by React Native codegen — must live in the same file as `Spec`.
export default TurboModuleRegistry.getEnforcing<Spec>('KeeptTurboModule');
