import { useCallback, useState } from 'react';

import { useShallow } from 'zustand/react/shallow';

import { findSelectedApp } from '@/domain/findSelectedApp';
import { useScreenRefresh } from '@/hooks/useScreenRefresh';
import {
  DEFAULT_APP_LIMITS,
  LIMIT_SLIDER_BOUNDS,
  normalizeAppLimits,
  trackedUsageStore,
  useAppLimitsStore,
  useSelectedAppsStore,
  useTrackedUsageStore,
} from '@/store';
import { MS_PER_MINUTE } from '@/utils/usage/constants';

import type { UseConfigureLimitsResult } from '../types';

export const useConfigureLimits = (appKey: string): UseConfigureLimitsResult => {
  const app = useSelectedAppsStore((state) => findSelectedApp(state.apps, appKey));
  const { storedLimits, setStoredLimits } = useAppLimitsStore(
    useShallow((state) => ({
      storedLimits: state.limitsByAppKey[appKey] ?? DEFAULT_APP_LIMITS,
      setStoredLimits: state.setLimits,
    })),
  );
  const usedMsToday = useTrackedUsageStore((state) => state.usageByPackage[appKey] ?? 0);

  const [draft, setDraft] = useState(storedLimits);
  const [draftAppKey, setDraftAppKey] = useState(appKey);
  const [syncedLimits, setSyncedLimits] = useState(storedLimits);

  if (appKey !== draftAppKey || storedLimits !== syncedLimits) {
    setDraftAppKey(appKey);
    setSyncedLimits(storedLimits);
    setDraft(storedLimits);
  }

  const refreshUsageSoft = useCallback(() => trackedUsageStore.getState().refreshUsage([appKey], false), [appKey]);
  const refreshUsageHard = useCallback(() => trackedUsageStore.getState().refreshUsage([appKey], true), [appKey]);

  useScreenRefresh(refreshUsageSoft, refreshUsageHard);

  const hardBlockMin = Math.max(LIMIT_SLIDER_BOUNDS.hardBlock.min, draft.warningMinutes);

  const setWarningMinutes = useCallback((warningMinutes: number) => {
    setDraft((current) => {
      const next = { ...current, warningMinutes };
      if (next.hardBlockMinutes < warningMinutes) {
        next.hardBlockMinutes = warningMinutes;
      }
      return next;
    });
  }, []);

  const setHardBlockMinutes = useCallback((hardBlockMinutes: number) => {
    setDraft((current) => ({ ...current, hardBlockMinutes }));
  }, []);

  const setStrictMode = useCallback((strictMode: boolean) => {
    setDraft((current) => ({ ...current, strictMode }));
  }, []);

  const save = useCallback(() => {
    setStoredLimits(appKey, normalizeAppLimits(draft));
  }, [appKey, draft, setStoredLimits]);

  const limitMsToday = draft.hardBlockMinutes * MS_PER_MINUTE;

  return {
    app,
    draft,
    hardBlockMin,
    usedMsToday,
    limitMsToday,
    setWarningMinutes,
    setHardBlockMinutes,
    setStrictMode,
    save,
  };
};
