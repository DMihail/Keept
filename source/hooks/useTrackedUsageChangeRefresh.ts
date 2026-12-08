/** @format */

import { useCallback } from 'react';

import { useFocusEffect } from '@react-navigation/native';

import { subscribeTrackedUsageChanged } from '@/specs';
import { trackedUsageStore } from '@/store';

import { useCoalescedAsyncRunner } from './useCoalescedAsyncRunner';

/** Soft-refreshes usage while the screen is focused and native monitoring emits live deltas. */
export const useTrackedUsageChangeRefresh = (refresh: () => void | Promise<void>, enabled = true): void => {
  const run = useCoalescedAsyncRunner(refresh);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) {
        return undefined;
      }

      const subscription = subscribeTrackedUsageChanged((event) => {
        if (event.packages.length > 0) {
          trackedUsageStore.getState().applyNativeUsage(event.packages);
          return;
        }

        run();
      });

      return () => {
        subscription.remove();
      };
    }, [enabled, run]),
  );
};
