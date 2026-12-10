/** @format */

import { createFixedRowGetItemLayout } from '@/list/createFixedRowGetItemLayout';
import { lineHeight, spacing } from '@/theme';

/** Name line (20) + caption gap (2) + caption line (23) is taller than the 40px icon. */
const TRACKED_APP_TEXT_BLOCK = lineHeight.sm + spacing.xs / 2 + lineHeight.caption;
const TRACKED_APP_ICON = 40;
const TRACKED_APP_PROGRESS = 6;

/** Icon-or-text block, then the 8px item gap, then the 6px progress bar. `listRows.gap` is 0. */
const TRACKED_APP_LIST_ROW_HEIGHT =
  Math.max(TRACKED_APP_ICON, TRACKED_APP_TEXT_BLOCK) + spacing.sm + TRACKED_APP_PROGRESS;
const TRACKED_APP_LIST_ROW_GAP = 0;

export const getTrackedAppListItemLayout = createFixedRowGetItemLayout(
  TRACKED_APP_LIST_ROW_HEIGHT,
  TRACKED_APP_LIST_ROW_GAP,
);
