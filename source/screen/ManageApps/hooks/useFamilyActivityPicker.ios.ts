/** @format */

import { useCallback, useState } from 'react';

import { invalidateInstalledAppsCache } from '@/domain/installedAppsCatalog';
import { mapInstalledApps } from '@/domain/mapInstalledApps';
import { presentFamilyActivityPicker } from '@/specs/keeptTurboModuleApi.ios';
import { selectedAppsStore } from '@/store';

const isPickerDismissed = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  (error as { code?: string }).code === 'family_activity_picker_cancelled';

/** Presents the iOS FamilyActivityPicker and replaces the tracked app selection. */
export const useFamilyActivityPicker = () => {
  const [isPicking, setIsPicking] = useState(false);

  const pickApps = useCallback(async () => {
    setIsPicking(true);

    try {
      const pickedApps = mapInstalledApps(await presentFamilyActivityPicker());
      selectedAppsStore.getState().replaceApps(pickedApps);
      invalidateInstalledAppsCache();
      return pickedApps;
    } catch (error) {
      if (isPickerDismissed(error)) {
        return [];
      }

      throw error;
    } finally {
      setIsPicking(false);
    }
  }, []);

  return { pickApps, isPicking };
};
