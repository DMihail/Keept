/** @format */

import { useEffect, useEffectEvent, useMemo, useRef } from 'react';
import { AppState } from 'react-native';

import { usageHistoryStore } from '@/store';
import { buildAppRowsSnapshotKey } from '@/utils/usage/appRowsSnapshotKey';
import type { DashboardAppRow } from '@/utils/usage/dashboardStats';
import { getLocalDayKey } from '@/utils/usage/localDayKey';
import { buildTodayHistoryEntry } from '@/utils/usage/statistics';

const PERSIST_USAGE_STEP_MS = 60_000;

/** Persists today's usage snapshot for statistics charts. */
export const useUsageHistorySync = (appRows: DashboardAppRow[], enabled = true): void => {
  const snapshotKey = useMemo(() => (enabled ? buildAppRowsSnapshotKey(appRows) : ''), [appRows, enabled]);
  const lastPersistedMsRef = useRef<number | null>(null);
  const pendingRef = useRef<{ dayKey: string; entry: NonNullable<ReturnType<typeof buildTodayHistoryEntry>> } | null>(
    null,
  );

  const flushPending = useEffectEvent(() => {
    const pending = pendingRef.current;

    if (!pending) {
      return;
    }

    pendingRef.current = null;
    lastPersistedMsRef.current = pending.entry.totalUsedMs;
    usageHistoryStore.getState().recordDay(pending.dayKey, pending.entry);
  });

  const recordCurrentRows = useEffectEvent(() => {
    const dayKey = getLocalDayKey();
    const entry = buildTodayHistoryEntry(appRows);

    if (!entry) {
      pendingRef.current = null;
      usageHistoryStore.getState().clearDay(dayKey);
      return;
    }

    const lastPersistedMs = lastPersistedMsRef.current;

    if (lastPersistedMs !== null && Math.abs(entry.totalUsedMs - lastPersistedMs) < PERSIST_USAGE_STEP_MS) {
      pendingRef.current = { dayKey, entry };
      return;
    }

    pendingRef.current = null;
    lastPersistedMsRef.current = entry.totalUsedMs;
    usageHistoryStore.getState().recordDay(dayKey, entry);
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }

    recordCurrentRows();
  }, [enabled, snapshotKey]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        flushPending();
      }
    });

    return () => {
      flushPending();
      subscription.remove();
    };
  }, []);
};
