/** Formatting helpers. Calendar dates are YYYY-MM-DD strings in the user's timezone. */

export function formatMinutes(m) {
  const mins = Math.max(0, Math.round(m || 0));
  const h = Math.floor(mins / 60);
  const r = mins % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
}

const parse = (d) => {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
};

export function addDays(d, n) {
  return new Date(parse(d).getTime() + n * 864e5).toISOString().slice(0, 10);
}

export function diffDays(a, b) {
  return Math.round((parse(b) - parse(a)) / 864e5);
}

export function todayLocal(timeZone) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function formatDate(d, opts = { month: 'short', day: 'numeric' }) {
  if (!d) return '—';
  return parse(d).toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
}

export function formatDateLong(d) {
  return formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' });
}

/** "Today", "Tomorrow", "Yesterday", "Mon, Jan 5", with a tone for styling. */
export function relativeDay(d, today) {
  if (!d) return { label: 'Unscheduled', tone: 'muted' };
  const n = diffDays(today, d);
  if (n === 0) return { label: 'Today', tone: 'primary' };
  if (n === 1) return { label: 'Tomorrow', tone: 'default' };
  if (n === -1) return { label: 'Yesterday', tone: 'danger' };
  if (n < 0) return { label: `${-n}d overdue`, tone: 'danger' };
  if (n < 7) return { label: formatDate(d, { weekday: 'short' }), tone: 'default' };
  return { label: formatDate(d), tone: 'muted' };
}

export function daysLeftLabel(targetDate, today) {
  const n = diffDays(today, targetDate);
  if (n < 0) return `${-n} day${n === -1 ? '' : 's'} past deadline`;
  if (n === 0) return 'Due today';
  return `${n} day${n === 1 ? '' : 's'} left`;
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 5) return 'Working late';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function relativeTime(iso) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  const d = Math.floor(diff / 86400);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const pluralize = (n, word, plural = `${word}s`) => `${n} ${n === 1 ? word : plural}`;
