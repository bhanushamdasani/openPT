const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Formats a Date in the user's local timezone as YYYY-MM-DD.
 */
export const toLocalISO = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Logical day anchored at 04:00 AM local time so late-night logs
 * (e.g. 12:30 AM – 03:59 AM) stay attached to the same training day.
 */
const logicalDate = (now: Date): Date => new Date(now.getTime() - 4 * 60 * 60 * 1000);

export const getToday = (now = new Date()): string => toLocalISO(logicalDate(now));

/**
 * Logical day-of-week index where Monday = 0 ... Sunday = 6.
 */
export const getTodayIndex = (now = new Date()): number => (logicalDate(now).getDay() + 6) % 7;
