import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

import { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SELECTED_APPS_ACCORDION_OPEN_SPRING, SELECTED_APPS_ACCORDION_SPRING } from '../constants';

/**
 * Animates selected-apps section height.
 * - Open/close: progress spring only (content stays opaque).
 * - Row growth while open: target height springs separately.
 */
export const useSelectedAppsAccordion = (isExpanded: boolean, expandedHeight: number, onCollapseEnd?: () => void) => {
  const progress = useSharedValue(isExpanded ? 1 : 0);
  const expandedHeightValue = useSharedValue(expandedHeight);
  const wasExpandedRef = useRef(isExpanded);
  // scheduleOnRN is not an Effect — keep a ref for the collapse callback.
  const onCollapseEndRef = useRef(onCollapseEnd);

  useLayoutEffect(() => {
    onCollapseEndRef.current = onCollapseEnd;
  }, [onCollapseEnd]);

  const notifyCollapseEnd = useCallback(() => {
    onCollapseEndRef.current?.();
  }, []);

  useEffect(() => {
    const wasExpanded = wasExpandedRef.current;
    wasExpandedRef.current = isExpanded;

    if (isExpanded && !wasExpanded) {
      expandedHeightValue.set(expandedHeight);
      progress.set(withSpring(1, SELECTED_APPS_ACCORDION_OPEN_SPRING));
      return;
    }

    if (!isExpanded && wasExpanded) {
      progress.set(
        withSpring(0, SELECTED_APPS_ACCORDION_SPRING, (finished) => {
          'worklet';

          if (finished) {
            scheduleOnRN(notifyCollapseEnd);
          }
        }),
      );
      return;
    }

    if (!isExpanded) {
      expandedHeightValue.set(expandedHeight);
      return;
    }

    if (expandedHeight !== expandedHeightValue.get()) {
      expandedHeightValue.set(withSpring(expandedHeight, SELECTED_APPS_ACCORDION_SPRING));
    }
  }, [expandedHeight, expandedHeightValue, isExpanded, notifyCollapseEnd, progress]);

  return useAnimatedStyle(() => ({
    height: interpolate(progress.get(), [0, 1], [0, expandedHeightValue.get()]),
    overflow: 'hidden',
  }));
};
