import { daysInclusive } from '../utils/dates.js';
import { goalProgress, overdueTasks, remainingEffort } from './progress.service.js';

export const HEALTH = {
  ON_TRACK: 'on_track',
  AT_RISK: 'at_risk',
  BEHIND: 'behind',
  COMPLETED: 'completed',
};

export const formatMinutes = (m) => {
  const h = Math.floor(m / 60);
  const r = Math.round(m % 60);
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
};

/**
 * Rule-based goal health. Every status comes with plain-language reasons so the user
 * can see exactly why a goal was classified the way it was.
 *
 * Rules (first match wins):
 *  Completed        – goal marked completed, or every roadmap task is done.
 *  Behind Schedule  – deadline passed with work left; OR remaining work exceeds the time
 *                     available before the deadline; OR overdue work ≥ 2 days of capacity.
 *  At Risk          – any overdue task; OR remaining work uses > 85% of available time.
 *  On Track         – otherwise.
 */
export function goalHealth({ goal, tasks, today }) {
  const progress = goalProgress(tasks);
  const daily = goal.dailyAvailableMinutes;
  const remaining = remainingEffort(tasks);
  const overdue = overdueTasks(tasks, today);
  const overdueMinutes = remainingEffort(overdue);
  const daysLeft = daysInclusive(today, goal.targetDate);
  const availableMinutes = daysLeft * daily;
  const loadRatio = availableMinutes > 0 ? remaining / availableMinutes : Infinity;

  const metrics = {
    remainingMinutes: remaining,
    availableMinutes,
    daysLeft,
    overdueCount: overdue.length,
    overdueMinutes,
    loadRatio: Number.isFinite(loadRatio) ? Math.round(loadRatio * 100) / 100 : null,
  };

  if (
    goal.status === 'completed' ||
    (progress.total > 0 && progress.completed === progress.total)
  ) {
    return {
      status: HEALTH.COMPLETED,
      label: 'Completed',
      reasons: ['All roadmap tasks are done.'],
      metrics,
    };
  }

  if (progress.total === 0) {
    return {
      status: HEALTH.ON_TRACK,
      label: 'On Track',
      reasons: ['No tasks yet — add tasks to start tracking.'],
      metrics,
    };
  }

  const behind = [];
  if (goal.targetDate < today) {
    behind.push(`Deadline passed with ${formatMinutes(remaining)} of work remaining.`);
  } else if (remaining > availableMinutes) {
    behind.push(
      `${formatMinutes(remaining)} of work left but only ${formatMinutes(availableMinutes)} available in ${daysLeft} day${daysLeft === 1 ? '' : 's'} at ${daily} min/day.`,
    );
  }
  if (overdue.length && overdueMinutes >= 2 * daily) {
    behind.push(
      `${overdue.length} overdue task${overdue.length === 1 ? '' : 's'} (${formatMinutes(overdueMinutes)}) — more than two days of capacity.`,
    );
  }
  if (behind.length) {
    return { status: HEALTH.BEHIND, label: 'Behind Schedule', reasons: behind, metrics };
  }

  const risk = [];
  if (overdue.length) {
    risk.push(
      `${overdue.length} overdue task${overdue.length === 1 ? '' : 's'} (${formatMinutes(overdueMinutes)}).`,
    );
  }
  if (loadRatio > 0.85) {
    risk.push(
      `Remaining work fills ${Math.round(loadRatio * 100)}% of the time left — little slack for missed days.`,
    );
  }
  if (risk.length) return { status: HEALTH.AT_RISK, label: 'At Risk', reasons: risk, metrics };

  return {
    status: HEALTH.ON_TRACK,
    label: 'On Track',
    reasons: [
      `${formatMinutes(remaining)} of work left with ${formatMinutes(availableMinutes)} available before the deadline.`,
    ],
    metrics,
  };
}
