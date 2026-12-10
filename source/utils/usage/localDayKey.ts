/** @format */

const LOCAL_DAY_KEY_PATTERN = /^\d{4}-\d{1,2}-\d{1,2}$/;

/** Local calendar day key (device timezone) for usage cache invalidation. */
export const getLocalDayKey = (date = new Date()): string => {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  return `${year}-${month}-${day}`;
};

/** True when `dayKey` is an unpadded `YYYY-M-D` key that is a real calendar date. */
export const isLocalDayKey = (dayKey: string): boolean => {
  if (!LOCAL_DAY_KEY_PATTERN.test(dayKey)) {
    return false;
  }

  const [year, month, day] = dayKey.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1) {
    return false;
  }

  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
};

/** Parses a local day key to a comparable timestamp (noon local). */
export const parseLocalDayKey = (dayKey: string): number => {
  const parts = dayKey.split('-').map(Number);

  if (parts.length !== 3 || parts.some((part) => Number.isNaN(part))) {
    return 0;
  }

  const [year, month, day] = parts;

  return new Date(year, month - 1, day, 12, 0, 0, 0).getTime();
};

/** Sorts day keys newest-first regardless of zero-padding in month/day segments. */
export const compareLocalDayKeys = (left: string, right: string): number =>
  parseLocalDayKey(right) - parseLocalDayKey(left);
