/** @format */

import { createFixedRowGetItemLayout } from '@/list/createFixedRowGetItemLayout';
import { spacing } from '@/theme';

/** Matches `appItem` in styles: card border (2) + vertical padding (32) + icon (48). */
const MANAGE_APP_LIST_ROW_HEIGHT = spacing.lg * 2 + 48 + 2;

/** `listRows.gap` is 0; the stride must not invent a gap between cards. */
const MANAGE_APP_LIST_ROW_GAP = 0;

export const getManageAppListItemLayout = createFixedRowGetItemLayout(
  MANAGE_APP_LIST_ROW_HEIGHT,
  MANAGE_APP_LIST_ROW_GAP,
);
