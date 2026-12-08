/** @format */

import type { UsageByPackage } from '@/domain/usageStatsCatalog';
import type { PackageUsage } from '@/specs/types';

export type TrackedUsageStore = {
  usageByPackage: UsageByPackage;
  isRefreshingUsage: boolean;
  seedUsageFromCache: () => void;
  applyNativeUsage: (packages: readonly PackageUsage[]) => void;
  refreshUsage: (packageNames: readonly string[], force?: boolean) => Promise<void>;
};
