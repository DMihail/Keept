/** @format */

import { type ComponentRef, useCallback, useEffect, useMemo, useRef } from 'react';

import type { LayoutChangeEvent, View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { sliderValueFromPosition } from '../utils/sliderValueFromPosition';

type SliderGestureParams = {
  valueMinutes: number;
  minMinutes: number;
  progressMinMinutes: number;
  maxMinutes: number;
  stepMinutes: number;
  onChange: (minutes: number) => void;
};

/** Pan gesture for the limit slider track (UI thread + relative coordinates). */
export const useSliderTrackGesture = ({
  valueMinutes,
  minMinutes,
  progressMinMinutes,
  maxMinutes,
  stepMinutes,
  onChange,
}: SliderGestureParams) => {
  const trackRef = useRef<ComponentRef<typeof View>>(null);
  const widthSv = useSharedValue(0);
  const minSv = useSharedValue(minMinutes);
  const maxSv = useSharedValue(maxMinutes);
  const stepSv = useSharedValue(stepMinutes);
  const visualMinSv = useSharedValue(progressMinMinutes);
  const committedSv = useSharedValue(valueMinutes);
  const paramsRef = useRef<SliderGestureParams>({
    valueMinutes,
    minMinutes,
    progressMinMinutes,
    maxMinutes,
    stepMinutes,
    onChange,
  });

  paramsRef.current = {
    valueMinutes,
    minMinutes,
    progressMinMinutes,
    maxMinutes,
    stepMinutes,
    onChange,
  };

  useEffect(() => {
    minSv.value = minMinutes;
    maxSv.value = maxMinutes;
    stepSv.value = stepMinutes;
    visualMinSv.value = progressMinMinutes;
    committedSv.value = valueMinutes;
  }, [
    committedSv,
    maxMinutes,
    maxSv,
    minMinutes,
    minSv,
    progressMinMinutes,
    stepMinutes,
    stepSv,
    valueMinutes,
    visualMinSv,
  ]);

  const commitMinutes = useCallback((next: number) => {
    const params = paramsRef.current;

    if (next !== params.valueMinutes) {
      params.onChange(next);
    }
  }, []);

  const handleTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;

      if (width > 0) {
        widthSv.value = width;
      }
    },
    [widthSv],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onBegin((event) => {
          'worklet';

          const next = sliderValueFromPosition(
            event.x,
            widthSv.value,
            minSv.value,
            maxSv.value,
            stepSv.value,
            visualMinSv.value,
          );

          if (next !== committedSv.value) {
            committedSv.value = next;
            scheduleOnRN(commitMinutes, next);
          }
        })
        .onUpdate((event) => {
          'worklet';

          const next = sliderValueFromPosition(
            event.x,
            widthSv.value,
            minSv.value,
            maxSv.value,
            stepSv.value,
            visualMinSv.value,
          );

          if (next !== committedSv.value) {
            committedSv.value = next;
            scheduleOnRN(commitMinutes, next);
          }
        }),
    [commitMinutes, committedSv, maxSv, minSv, stepSv, visualMinSv, widthSv],
  );

  return {
    trackRef,
    panGesture,
    handleTrackLayout,
  };
};
