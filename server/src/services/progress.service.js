/**
 * Pure progress calculations. Nothing here touches the database, so every rule is
 * unit-testable and the API never stores derived numbers that could drift.
 */

export const isDone = (task) => task.status === 'completed';
export const idOf = (v) => (v == null ? null : String(v._id ?? v));

/** Remaining minutes for one task. A partially ticked checklist reduces the remainder. */
export function remainingMinutesForTask(task) {
  if (isDone(task)) return 0;
  const est = Number(task.estimatedMinutes) || 0;
  const list = task.checklist ?? [];
  if (!list.length) return est;
  const doneCount = list.filter((i) => i.done).length;
  return Math.round(est * (1 - doneCount / list.length));
}

/** Sum of remaining estimated effort across unfinished tasks (minutes). */
export function remainingEffort(tasks) {
  return tasks.reduce((sum, t) => sum + remainingMinutesForTask(t), 0);
}

/**
 * Goal progress = completed roadmap tasks / total roadmap tasks × 100.
 * Checklist items are deliberately NOT counted as tasks.
 */
export function goalProgress(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(isDone).length;
  const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
  return {
    total,
    completed,
    inProgress,
    pending: total - completed - inProgress,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    remainingMinutes: remainingEffort(tasks),
    totalMinutes: tasks.reduce((s, t) => s + (Number(t.estimatedMinutes) || 0), 0),
  };
}

/** Unfinished tasks scheduled before `today`. */
export function overdueTasks(tasks, today) {
  return tasks.filter((t) => !isDone(t) && t.scheduledDate && t.scheduledDate < today);
}

export function daysOverdue(task, today) {
  if (isDone(task) || !task.scheduledDate || task.scheduledDate >= today) return 0;
  const a = Date.parse(`${task.scheduledDate}T00:00:00Z`);
  const b = Date.parse(`${today}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

/** Status of a milestone derived from its tasks. */
export function milestoneStatus(tasks) {
  if (tasks.length === 0) return 'not_started';
  if (tasks.every(isDone)) return 'completed';
  if (tasks.some((t) => isDone(t) || t.status === 'in_progress')) return 'in_progress';
  return 'not_started';
}

/** Per-milestone progress, in roadmap order. */
export function milestoneProgress(milestones, tasks, today) {
  const byMilestone = new Map();
  for (const t of tasks) {
    const key = idOf(t.milestoneId);
    if (!byMilestone.has(key)) byMilestone.set(key, []);
    byMilestone.get(key).push(t);
  }
  return [...milestones]
    .sort((a, b) => a.order - b.order)
    .map((m) => {
      const list = byMilestone.get(idOf(m)) ?? [];
      const p = goalProgress(list);
      const status = milestoneStatus(list);
      return {
        id: idOf(m),
        title: m.title,
        description: m.description ?? '',
        order: m.order,
        targetDate: m.targetDate ?? null,
        status,
        total: p.total,
        completed: p.completed,
        percent: p.percent,
        remainingMinutes: p.remainingMinutes,
        isOverdue: Boolean(
          status !== 'completed' && m.targetDate && today && m.targetDate < today && list.length,
        ),
      };
    });
}

/**
 * The goal's "current" milestone: the earliest milestone (by order) that still has
 * unfinished tasks. Tasks in later milestones are considered blocked until it is done.
 */
export function currentMilestoneId(milestones, tasks) {
  const sorted = [...milestones].sort((a, b) => a.order - b.order);
  for (const m of sorted) {
    const id = idOf(m);
    if (tasks.some((t) => idOf(t.milestoneId) === id && !isDone(t))) return id;
  }
  return null;
}

/** Minutes of this goal's work completed on `today` (user's local calendar). */
export function minutesCompletedOn(tasks, today, toLocal) {
  return tasks
    .filter((t) => isDone(t) && t.completedAt && toLocal(t.completedAt) === today)
    .reduce((s, t) => s + (Number(t.estimatedMinutes) || 0), 0);
}

/** Today's remaining capacity for a goal given what has already been completed today. */
export function dailyCapacity(dailyMinutes, completedTodayMinutes = 0) {
  return Math.max(0, (Number(dailyMinutes) || 0) - completedTodayMinutes);
}
