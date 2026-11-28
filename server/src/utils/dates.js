/**
 * Date helpers. GoalForge stores calendar dates (task schedules, deadlines) as
 * "YYYY-MM-DD" strings in the user's local calendar, and timestamps (completedAt)
 * as real Dates. These helpers bridge the two without timezone drift.
 */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const isDateString = (s) =>
  typeof s === 'string' && DATE_RE.test(s) && !Number.isNaN(parse(s));

function parse(s) {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(dateStr, n) {
  const t = new Date(parse(dateStr) + n * 86400000);
  return t.toISOString().slice(0, 10);
}

/** Whole days from a to b (b - a). */
export function diffDays(a, b) {
  return Math.round((parse(b) - parse(a)) / 86400000);
}

/** Inclusive count of calendar days from a to b; 0 when b < a. */
export function daysInclusive(a, b) {
  return Math.max(0, diffDays(a, b) + 1);
}

export function isValidTimeZone(tz) {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date of `date` (Date or ms) in `timeZone`, as YYYY-MM-DD. */
export function toLocalDate(date, timeZone = 'UTC') {
  const tz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(date));
}

export function todayIn(timeZone, now = new Date()) {
  return toLocalDate(now, timeZone);
}

export const minDate = (a, b) => (a <= b ? a : b);
export const maxDate = (a, b) => (a >= b ? a : b);
