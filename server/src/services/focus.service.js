import { addDays } from '../utils/dates.js';
import {
  currentMilestoneId,
  daysOverdue,
  idOf,
  isDone,
  remainingMinutesForTask,
} from './progress.service.js';

/**
 * Transparent next-action recommendation. No AI involved.
 *
 * score = overdue (40 + 3/day, capped at +21)
 *       + scheduled today (25)
 *       + already in progress (15)
 *       + priority (high 20 / medium 10 / low 0)
 *       + due within 2 days (8)
 *       + goal at risk / behind schedule (5 / 10)
 *
 * Tasks in a milestone after the goal's current milestone are "blocked" and are never
 * recommended while earlier milestone work remains.
 */
export const WEIGHTS = {
  overdueBase: 40,
  overduePerDay: 3,
  overdueDayCap: 7,
  today: 25,
  inProgress: 15,
  priority: { high: 20, medium: 10, low: 0 },
  soon: 8,
  health: { at_risk: 5, behind: 10 },
};

export function scoreTask(task, { today, goalHealthStatus }) {
  const reasons = [];
  let score = 0;
  const od = daysOverdue(task, today);
  if (od > 0) {
    score += WEIGHTS.overdueBase + WEIGHTS.overduePerDay * Math.min(od, WEIGHTS.overdueDayCap);
    reasons.push(`Overdue by ${od} day${od === 1 ? '' : 's'}`);
  } else if (task.scheduledDate === today) {
    score += WEIGHTS.today;
    reasons.push('Scheduled today');
  } else if (task.scheduledDate <= addDays(today, 2)) {
    score += WEIGHTS.soon;
    reasons.push('Due soon');
  }
  if (task.status === 'in_progress') {
    score += WEIGHTS.inProgress;
    reasons.push('Already in progress');
  }
  const p = WEIGHTS.priority[task.priority] ?? 10;
  score += p;
  if (task.priority === 'high') reasons.push('High priority');
  const h = WEIGHTS.health[goalHealthStatus] ?? 0;
  if (h) {
    score += h;
    reasons.push(goalHealthStatus === 'behind' ? 'Goal is behind schedule' : 'Goal is at risk');
  }
  return { score, reasons };
}

/**
 * @param tasks   unfinished + completed tasks for active goals
 * @param goals   active goals (with milestones, dailyAvailableMinutes)
 * @param healthByGoal Map(goalId -> health status string)
 * @param completedTodayByGoal Map(goalId -> minutes completed today)
 */
export function buildFocus({
  tasks,
  goals,
  today,
  healthByGoal = new Map(),
  completedTodayByGoal = new Map(),
}) {
  const goalById = new Map(goals.map((g) => [idOf(g), g]));
  const tasksByGoal = new Map();
  for (const t of tasks) {
    const gid = idOf(t.goalId);
    if (!goalById.has(gid)) continue;
    if (!tasksByGoal.has(gid)) tasksByGoal.set(gid, []);
    tasksByGoal.get(gid).push(t);
  }

  const candidates = [];
  const blockedIds = new Set();
  for (const [gid, list] of tasksByGoal) {
    const goal = goalById.get(gid);
    const current = currentMilestoneId(goal.milestones, list);
    const currentOrder = goal.milestones.find((m) => idOf(m) === current)?.order ?? Infinity;
    const orderOf = new Map(goal.milestones.map((m) => [idOf(m), m.order]));
    for (const t of list) {
      if (isDone(t)) continue;
      const blocked = (orderOf.get(idOf(t.milestoneId)) ?? 0) > currentOrder;
      if (blocked) {
        blockedIds.add(idOf(t));
        continue;
      }
      const { score, reasons } = scoreTask(t, { today, goalHealthStatus: healthByGoal.get(gid) });
      candidates.push({
        task: t,
        score,
        reasons,
        minutes: Math.max(5, remainingMinutesForTask(t)),
      });
    }
  }

  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      (a.task.scheduledDate < b.task.scheduledDate
        ? -1
        : a.task.scheduledDate > b.task.scheduledDate
          ? 1
          : 0) ||
      (a.task.order ?? 0) - (b.task.order ?? 0),
  );

  // Greedy focus list: respect each goal's remaining capacity for today.
  const remainingByGoal = new Map(
    goals.map((g) => [
      idOf(g),
      Math.max(0, g.dailyAvailableMinutes - (completedTodayByGoal.get(idOf(g)) ?? 0)),
    ]),
  );
  const focus = [];
  for (const c of candidates) {
    // Only pull work that is due (overdue, today, or soon) into today's focus.
    if (c.task.scheduledDate > addDays(today, 2)) continue;
    const gid = idOf(c.task.goalId);
    const left = remainingByGoal.get(gid) ?? 0;
    if (c.minutes <= left || (left === goalById.get(gid)?.dailyAvailableMinutes && left > 0)) {
      focus.push(c);
      remainingByGoal.set(gid, Math.max(0, left - c.minutes));
    }
  }

  const capacityMinutes = goals.reduce((s, g) => s + g.dailyAvailableMinutes, 0);
  const completedTodayMinutes = [...completedTodayByGoal.values()].reduce((s, m) => s + m, 0);

  return {
    recommended: candidates[0] ?? null,
    focus,
    blockedIds,
    capacity: {
      totalMinutes: capacityMinutes,
      completedMinutes: completedTodayMinutes,
      focusMinutes: focus.reduce((s, c) => s + c.minutes, 0),
      remainingMinutes: Math.max(0, capacityMinutes - completedTodayMinutes),
    },
  };
}
