import crypto from 'node:crypto';
import { addDays, daysInclusive, diffDays } from '../utils/dates.js';
import { idOf, isDone, remainingMinutesForTask } from './progress.service.js';
import { formatMinutes } from './health.service.js';

/**
 * Deterministic scheduling engine.
 *
 * Model: each goal has a daily time budget (`dailyMinutes`). Tasks are packed into days
 * in roadmap order. A task starts on a day only if it fits in what is left of that day,
 * or if the day is still empty. A task longer than a whole day starts on a fresh day and
 * its remainder carries over into the following day(s), so no day is ever loaded beyond
 * its budget.
 */

export const MAX_DAILY_MINUTES = 720;
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

/**
 * Pack `items` ([{ id, minutes }]) sequentially into days starting at `startDate`.
 * `firstDayUsedMinutes` accounts for work already done on the start day.
 * Returns { dates: Map(id -> YYYY-MM-DD), endDate, spans: Set(ids longer than a day) }.
 */
export function packSequential(items, { startDate, dailyMinutes, firstDayUsedMinutes = 0 }) {
  if (!(dailyMinutes > 0)) throw new Error('dailyMinutes must be positive');
  const dates = new Map();
  const spans = new Set();
  let day = startDate;
  let used = Math.max(0, firstDayUsedMinutes);
  while (used >= dailyMinutes) {
    day = addDays(day, 1);
    used -= dailyMinutes;
  }
  let endDate = null;

  for (const item of items) {
    const m = Math.max(1, Math.round(item.minutes));
    if (used > 0 && used + m > dailyMinutes) {
      day = addDays(day, 1);
      used = 0;
    }
    dates.set(item.id, day);
    if (m > dailyMinutes) spans.add(item.id);
    used += m;
    while (used > dailyMinutes) {
      day = addDays(day, 1);
      used -= dailyMinutes;
    }
    endDate = day;
  }
  return { dates, endDate, spans };
}

/**
 * Verify that a set of dated items respects the packing rules above.
 * `items` are [{ id, minutes, date }] in the intended work sequence.
 * Returns a list of human-readable violations (empty when valid).
 */
export function validateSchedule(items, { startDate, dailyMinutes, firstDayUsedMinutes = 0 }) {
  const violations = [];
  const sorted = items
    .map((it, seq) => ({ ...it, seq }))
    .sort((a, b) => (a.date === b.date ? a.seq - b.seq : a.date < b.date ? -1 : 1));

  let prevDate = null;
  let carry = 0;
  for (let i = 0; i < sorted.length;) {
    const date = sorted[i].date;
    if (date < startDate) violations.push(`"${sorted[i].id}" is scheduled in the past (${date}).`);
    if (prevDate) carry = Math.max(0, carry - dailyMinutes * (diffDays(prevDate, date) - 1));
    let used = carry + (date === startDate ? firstDayUsedMinutes : 0);
    while (i < sorted.length && sorted[i].date === date) {
      const m = Math.max(1, Math.round(sorted[i].minutes));
      if (used > 0 && used + m > dailyMinutes) {
        violations.push(`${date} exceeds the ${dailyMinutes} min daily budget.`);
      }
      used += m;
      i += 1;
    }
    carry = Math.max(0, used - dailyMinutes);
    prevDate = date;
  }
  return [...new Set(violations)];
}

/** Sort tasks into the order they should be worked: milestone order, then task order. */
export function sequenceTasks(tasks, milestones) {
  const mOrder = new Map(milestones.map((m) => [idOf(m), m.order]));
  return [...tasks].sort((a, b) => {
    const ma = mOrder.get(idOf(a.milestoneId)) ?? 999;
    const mb = mOrder.get(idOf(b.milestoneId)) ?? 999;
    if (ma !== mb) return ma - mb;
    if ((a.deferred ? 1 : 0) !== (b.deferred ? 1 : 0)) return a.deferred ? 1 : -1;
    if ((a.order ?? 0) !== (b.order ?? 0)) return (a.order ?? 0) - (b.order ?? 0);
    return (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
  });
}

/** Smallest daily budget (in 15-minute steps) that fits `items` by `targetDate`, or null. */
export function minimumDailyMinutesToFit(
  items,
  { startDate, targetDate, firstDayUsedMinutes = 0 },
) {
  if (!items.length) return null;
  if (targetDate < startDate) return null;
  for (let daily = 15; daily <= MAX_DAILY_MINUTES; daily += 15) {
    const { endDate } = packSequential(items, {
      startDate,
      dailyMinutes: daily,
      firstDayUsedMinutes,
    });
    if (endDate <= targetDate) return daily;
  }
  return null;
}

function feasibility(items, { startDate, targetDate, dailyMinutes, firstDayUsedMinutes, endDate }) {
  const requiredMinutes = items.reduce((s, i) => s + i.minutes, 0);
  const days = daysInclusive(startDate, targetDate);
  const availableMinutes = Math.max(0, days * dailyMinutes - firstDayUsedMinutes);
  const fits = !items.length || (endDate != null && endDate <= targetDate);
  return {
    fits,
    requiredMinutes,
    availableMinutes,
    daysAvailable: days,
    projectedEndDate: endDate,
    overflowDays: fits || !endDate ? 0 : diffDays(targetDate, endDate),
    recommendedTargetDate: fits ? null : endDate,
    recommendedDailyMinutes: fits
      ? null
      : minimumDailyMinutesToFit(items, { startDate, targetDate, firstDayUsedMinutes }),
  };
}

/**
 * Assign dates to a freshly generated (or edited) roadmap.
 * `milestones`: [{ title, description, tasks: [{ estimatedMinutes, ... }] }] in order.
 */
export function scheduleRoadmap({ milestones, startDate, targetDate, dailyMinutes }) {
  const items = [];
  milestones.forEach((m, mi) =>
    m.tasks.forEach((t, ti) => items.push({ id: `${mi}:${ti}`, minutes: t.estimatedMinutes })),
  );
  const { dates, endDate } = packSequential(items, { startDate, dailyMinutes });
  const scheduled = milestones.map((m, mi) => {
    const tasks = m.tasks.map((t, ti) => ({ ...t, scheduledDate: dates.get(`${mi}:${ti}`) }));
    return {
      ...m,
      order: mi + 1,
      tasks,
      targetDate: tasks.length ? tasks[tasks.length - 1].scheduledDate : startDate,
    };
  });
  return {
    milestones: scheduled,
    feasibility: feasibility(items, {
      startDate,
      targetDate,
      dailyMinutes,
      firstDayUsedMinutes: 0,
      endDate,
    }),
  };
}

/** Stable fingerprint of everything an adaptation preview depends on. */
export function planFingerprint(goal, tasks) {
  const payload = {
    targetDate: goal.targetDate,
    daily: goal.dailyAvailableMinutes,
    status: goal.status,
    milestones: [...goal.milestones].map((m) => [idOf(m), m.order]).sort(),
    tasks: tasks
      .map((t) => [
        idOf(t),
        t.status,
        t.scheduledDate,
        t.estimatedMinutes,
        t.priority,
        t.order,
        idOf(t.milestoneId),
        (t.checklist ?? []).filter((c) => c.done).length,
      ])
      .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  };
  return crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 32);
}

/**
 * Apply accepted AI suggestions to the unfinished task list *virtually* (no DB writes).
 * Supported: simplify (smaller estimate / clearer title), split (2–4 parts), deprioritize
 * (priority → low and worked last within its milestone). Unknown or completed task IDs are
 * ignored, so a suggestion can never touch completed work.
 */
export function applySuggestionsVirtually(unfinished, suggestions = []) {
  const byId = new Map(unfinished.map((t) => [idOf(t), { ...t, _id: idOf(t) }]));
  const applied = [];
  const splits = new Map();
  for (const s of suggestions) {
    const t = byId.get(String(s.taskId));
    if (!t) continue;
    if (s.type === 'simplify' && s.newEstimatedMinutes) {
      t.estimatedMinutes = s.newEstimatedMinutes;
      if (s.newTitle) t.title = s.newTitle;
      t.checklist = [];
      applied.push(s);
    } else if (s.type === 'deprioritize') {
      t.priority = 'low';
      t.deferred = true;
      applied.push(s);
    } else if (s.type === 'split' && Array.isArray(s.parts) && s.parts.length >= 2) {
      splits.set(idOf(t), s.parts);
      applied.push(s);
    }
  }
  const result = [];
  for (const t of unfinished) {
    const v = byId.get(idOf(t));
    const parts = splits.get(idOf(t));
    if (!parts) {
      result.push(v);
      continue;
    }
    parts.forEach((p, i) => {
      result.push({
        ...v,
        _id: i === 0 ? v._id : `new:${v._id}:${i}`,
        isNew: i > 0,
        splitFrom: i > 0 ? v._id : undefined,
        title: p.title,
        estimatedMinutes: p.estimatedMinutes,
        order: (v.order ?? 0) + i / 10,
        status: i === 0 ? v.status : 'pending',
        checklist: [],
      });
    });
  }
  return { tasks: result, applied };
}

/**
 * Build an adaptation proposal. Completed tasks are never modified or rescheduled.
 *
 * @returns proposal with previous vs proposed schedule, feasibility, and explanation.
 */
export function proposeAdaptation({
  goal,
  tasks,
  today,
  dailyMinutes = goal.dailyAvailableMinutes,
  targetDate = goal.targetDate,
  completedTodayMinutes = 0,
  suggestions = [],
}) {
  const completed = tasks.filter(isDone);
  const unfinishedOriginal = tasks.filter((t) => !isDone(t));
  const overdue = unfinishedOriginal.filter((t) => t.scheduledDate < today);
  const { tasks: unfinished, applied } = applySuggestionsVirtually(unfinishedOriginal, suggestions);

  const ordered = sequenceTasks(unfinished, goal.milestones);
  const items = ordered.map((t) => ({
    id: idOf(t),
    minutes: Math.max(5, remainingMinutesForTask(t)),
  }));
  const startDate = today;
  const firstDayUsedMinutes = Math.min(completedTodayMinutes, dailyMinutes);
  const { dates, endDate, spans } = packSequential(items, {
    startDate,
    dailyMinutes,
    firstDayUsedMinutes,
  });

  const milestoneTitle = new Map(goal.milestones.map((m) => [idOf(m), m.title]));
  const originalById = new Map(unfinishedOriginal.map((t) => [idOf(t), t]));
  const changes = ordered.map((t, seq) => {
    const prev = originalById.get(idOf(t));
    return {
      taskId: idOf(t),
      isNew: Boolean(t.isNew),
      splitFrom: t.splitFrom,
      seq,
      milestoneId: idOf(t.milestoneId),
      milestoneTitle: milestoneTitle.get(idOf(t.milestoneId)) ?? '',
      title: t.title,
      status: t.status,
      priority: t.priority,
      previousDate: prev && !t.isNew ? prev.scheduledDate : null,
      proposedDate: dates.get(idOf(t)),
      previousMinutes: prev && !t.isNew ? prev.estimatedMinutes : null,
      proposedMinutes: t.estimatedMinutes,
      spansMultipleDays: spans.has(idOf(t)),
      wasOverdue: Boolean(prev && !t.isNew && prev.scheduledDate < today),
    };
  });

  const rescheduledCount = changes.filter(
    (c) => !c.isNew && c.previousDate !== c.proposedDate,
  ).length;

  // Milestone target dates: completed milestones keep theirs; others end on their last task.
  const lastDateByMilestone = new Map();
  for (const c of changes) {
    const cur = lastDateByMilestone.get(c.milestoneId);
    if (!cur || c.proposedDate > cur) lastDateByMilestone.set(c.milestoneId, c.proposedDate);
  }
  const milestoneTargets = goal.milestones.map((m) => ({
    milestoneId: idOf(m),
    title: m.title,
    previousDate: m.targetDate ?? null,
    proposedDate: lastDateByMilestone.get(idOf(m)) ?? m.targetDate ?? null,
  }));

  const feas = feasibility(items, {
    startDate,
    targetDate,
    dailyMinutes,
    firstDayUsedMinutes,
    endDate,
  });

  // When the plan cannot fit, point at low-priority work the user could choose to drop.
  let deferCandidates = [];
  if (!feas.fits) {
    const overflowMinutes = Math.max(0, feas.requiredMinutes - feas.availableMinutes);
    let freed = 0;
    for (const t of [...ordered].reverse()) {
      if (freed >= overflowMinutes) break;
      if (t.priority !== 'low' || t.status === 'in_progress') continue;
      const minutes = Math.max(5, remainingMinutesForTask(t));
      deferCandidates.push({ taskId: idOf(t), title: t.title, minutes });
      freed += minutes;
    }
    if (freed < overflowMinutes) deferCandidates = deferCandidates.slice(0, 5);
  }

  const explanation = [];
  if (overdue.length) {
    explanation.push(
      `${overdue.length} unfinished task${overdue.length === 1 ? ' is' : 's are'} overdue and will be moved to today or later.`,
    );
  }
  if (dailyMinutes !== goal.dailyAvailableMinutes) {
    explanation.push(
      `Daily time changes from ${goal.dailyAvailableMinutes} to ${dailyMinutes} minutes.`,
    );
  }
  if (targetDate !== goal.targetDate) {
    explanation.push(`Deadline moves from ${goal.targetDate} to ${targetDate}.`);
  }
  if (firstDayUsedMinutes > 0) {
    explanation.push(
      `${formatMinutes(firstDayUsedMinutes)} already completed today counts against today's budget.`,
    );
  }
  if (applied.length) {
    explanation.push(
      `${applied.length} suggested change${applied.length === 1 ? '' : 's'} applied (split / simplify / deprioritize).`,
    );
  }
  if (feas.fits) {
    explanation.push(
      items.length
        ? `${formatMinutes(feas.requiredMinutes)} of remaining work fits by ${feas.projectedEndDate} without exceeding ${dailyMinutes} min/day.`
        : 'No unfinished work remains.',
    );
  } else {
    explanation.push(
      `${formatMinutes(feas.requiredMinutes)} of remaining work needs until ${feas.projectedEndDate} at ${dailyMinutes} min/day — ${feas.overflowDays} day${feas.overflowDays === 1 ? '' : 's'} past the deadline.`,
    );
  }

  const violations = validateSchedule(
    changes.map((c) => ({ id: c.taskId, minutes: items[c.seq].minutes, date: c.proposedDate })),
    { startDate, dailyMinutes, firstDayUsedMinutes },
  );

  return {
    today,
    dailyMinutes,
    targetDate,
    completedTaskCount: completed.length,
    unfinishedTaskCount: unfinishedOriginal.length,
    overdueCount: overdue.length,
    rescheduledCount,
    changes,
    milestoneTargets,
    feasibility: feas,
    deferCandidates,
    appliedSuggestions: applied,
    explanation,
    violations,
  };
}
