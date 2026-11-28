import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { addDays, diffDays, toLocalDate } from '../utils/dates.js';
import { goalHealth } from './health.service.js';
import { goalProgress } from './progress.service.js';

/**
 * A "streak day" is a calendar day (in the user's timezone) on which at least one roadmap
 * task was completed. Checklist ticks and edits do not count. Reopening a task removes
 * its completion, so streaks always reflect real, current completion data.
 */

/** Map of YYYY-MM-DD -> number of tasks completed that day. */
export function completionsByDay(tasks, timeZone) {
  const map = new Map();
  for (const t of tasks) {
    if (t.status !== 'completed' || !t.completedAt) continue;
    const d = toLocalDate(t.completedAt, timeZone);
    map.set(d, (map.get(d) ?? 0) + 1);
  }
  return map;
}

/**
 * Current streak counts back from today; if nothing is done yet today the streak is
 * still "alive" from yesterday (you have until midnight to keep it going).
 */
export function computeStreaks(activeDays, today) {
  const days = [...new Set(activeDays)].filter((d) => d <= today).sort();
  let longest = 0;
  let run = 0;
  let prev = null;
  for (const d of days) {
    run = prev && diffDays(prev, d) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  const set = new Set(days);
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, longest, activeToday: set.has(today) };
}

/** Dense day series [{ date, count }] from `from` to `to` inclusive. */
export function daySeries(byDay, from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ date: d, count: byDay.get(d) ?? 0 });
  return out;
}

/** Weekly totals for the last `weeks` weeks (weeks start on Monday). */
export function weeklySeries(byDay, today, weeks = 8) {
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const thisMonday = addDays(today, -dow);
  const out = [];
  for (let w = weeks - 1; w >= 0; w -= 1) {
    const start = addDays(thisMonday, -7 * w);
    let count = 0;
    for (let i = 0; i < 7; i += 1) count += byDay.get(addDays(start, i)) ?? 0;
    out.push({ weekStart: start, count });
  }
  return out;
}

/** Heatmap grid for the last 12 weeks, aligned so each column is a Monday–Sunday week. */
export function heatmap(byDay, today, weeks = 12) {
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = addDays(today, -dow - 7 * (weeks - 1));
  const end = addDays(start, weeks * 7 - 1);
  const days = daySeries(byDay, start, end).map((d) => ({ ...d, future: d.date > today }));
  const max = Math.max(0, ...days.map((d) => d.count));
  return { start, end, max, days };
}

// ---------- Data access (kept thin; all maths above is pure) ----------

async function loadUserData(user) {
  const goals = await Goal.find({ userId: user._id }).lean();
  const tasks = await Task.find(
    { userId: user._id },
    {
      goalId: 1,
      milestoneId: 1,
      status: 1,
      completedAt: 1,
      estimatedMinutes: 1,
      scheduledDate: 1,
      checklist: 1,
      order: 1,
      priority: 1,
    },
  ).lean();
  return { goals, tasks };
}

export async function overview(user, { today }) {
  const { goals, tasks } = await loadUserData(user);
  const byDay = completionsByDay(tasks, user.timezone);
  const streaks = computeStreaks([...byDay.keys()], today);
  const nonArchivedIds = new Set(
    goals.filter((g) => g.status !== 'archived').map((g) => String(g._id)),
  );
  const relevant = tasks.filter((t) => nonArchivedIds.has(String(t.goalId)));
  const totals = goalProgress(relevant);
  const last7 = daySeries(byDay, addDays(today, -6), today);
  const minutesThisWeek = relevant
    .filter(
      (t) =>
        t.status === 'completed' &&
        t.completedAt &&
        toLocalDate(t.completedAt, user.timezone) >= addDays(today, -6),
    )
    .reduce((s, t) => s + t.estimatedMinutes, 0);

  const goalsProgress = goals
    .filter((g) => g.status !== 'archived')
    .map((g) => {
      const list = tasks.filter((t) => String(t.goalId) === String(g._id));
      const p = goalProgress(list);
      return {
        id: String(g._id),
        title: g.title,
        status: g.status,
        percent: p.percent,
        completed: p.completed,
        total: p.total,
        health: goalHealth({ goal: g, tasks: list, today }).status,
      };
    });

  return {
    date: today,
    activeGoals: goals.filter((g) => g.status === 'active').length,
    completedGoals: goals.filter((g) => g.status === 'completed').length,
    tasks: {
      total: totals.total,
      completed: totals.completed,
      inProgress: totals.inProgress,
      pending: totals.pending,
      percent: totals.percent,
    },
    streak: streaks,
    last7Days: last7,
    completedLast7: last7.reduce((s, d) => s + d.count, 0),
    minutesLast7: minutesThisWeek,
    weekly: weeklySeries(byDay, today, 8),
    goals: goalsProgress,
  };
}

export async function activity(user, { today }) {
  const tasks = await Task.find(
    { userId: user._id, status: 'completed' },
    { status: 1, completedAt: 1 },
  ).lean();
  const byDay = completionsByDay(tasks, user.timezone);
  const streaks = computeStreaks([...byDay.keys()], today);
  return { date: today, streak: streaks, heatmap: heatmap(byDay, today, 12) };
}
