import mongoose from 'mongoose';
import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { badRequest, notFound } from '../utils/errors.js';
import { runAtomic } from '../utils/atomic.js';
import { toLocalDate } from '../utils/dates.js';
import { serializeGoalBase, serializeTask, sid } from '../utils/serialize.js';
import { goalHealth } from './health.service.js';
import {
  currentMilestoneId,
  goalProgress,
  milestoneProgress,
  minutesCompletedOn,
  overdueTasks,
} from './progress.service.js';

export async function loadOwnedGoal(userId, goalId) {
  if (!mongoose.isValidObjectId(goalId)) throw notFound('Goal not found');
  const goal = await Goal.findOne({ _id: goalId, userId });
  if (!goal) throw notFound('Goal not found');
  return goal;
}

/** Compute every derived view of a goal from its tasks (nothing derived is stored). */
export function summarizeGoal(goal, tasks, { today, timeZone }) {
  const progress = goalProgress(tasks);
  const health = goalHealth({ goal, tasks, today });
  const milestones = milestoneProgress(goal.milestones, tasks, today);
  const currentId = currentMilestoneId(goal.milestones, tasks);
  const overdue = overdueTasks(tasks, today);
  const completedToday = minutesCompletedOn(tasks, today, (d) => toLocalDate(d, timeZone));
  return {
    ...serializeGoalBase(goal),
    progress,
    health,
    milestones,
    currentMilestoneId: currentId,
    overdueCount: overdue.length,
    completedTodayMinutes: completedToday,
    needsAdaptation:
      goal.status === 'active' &&
      (health.status === 'behind' || health.status === 'at_risk') &&
      progress.total > 0,
    lastAdaptation: goal.adaptationHistory?.length
      ? goal.adaptationHistory[goal.adaptationHistory.length - 1]
      : null,
  };
}

export async function listGoals(user, { today, status } = {}) {
  const filter = { userId: user._id };
  if (status) filter.status = status;
  const goals = await Goal.find(filter).sort({ status: 1, createdAt: -1 }).lean();
  const tasks = await Task.find(
    { userId: user._id, goalId: { $in: goals.map((g) => g._id) } },
    {
      goalId: 1,
      milestoneId: 1,
      status: 1,
      estimatedMinutes: 1,
      scheduledDate: 1,
      completedAt: 1,
      checklist: 1,
      priority: 1,
      order: 1,
    },
  ).lean();
  const byGoal = new Map();
  for (const t of tasks) {
    const k = sid(t.goalId);
    if (!byGoal.has(k)) byGoal.set(k, []);
    byGoal.get(k).push(t);
  }
  return goals.map((g) => {
    const s = summarizeGoal(g, byGoal.get(sid(g)) ?? [], { today, timeZone: user.timezone });
    delete s.lastAdaptation;
    return s;
  });
}

export async function getGoalDetail(user, goalId, { today }) {
  const goal = await loadOwnedGoal(user._id, goalId);
  const mOrder = new Map(goal.milestones.map((m) => [sid(m), m.order]));
  const tasks = (await Task.find({ goalId: goal._id, userId: user._id }).lean()).sort(
    (a, b) =>
      (mOrder.get(sid(a.milestoneId)) ?? 999) - (mOrder.get(sid(b.milestoneId)) ?? 999) ||
      (a.order ?? 0) - (b.order ?? 0) ||
      String(a._id).localeCompare(String(b._id)),
  );
  return {
    ...summarizeGoal(goal, tasks, { today, timeZone: user.timezone }),
    adaptationHistory: [...goal.adaptationHistory]
      .reverse()
      .map((a) => ({ ...a.toObject(), id: sid(a) })),
    tasks: tasks.map(serializeTask),
  };
}

export async function updateGoal(user, goalId, input) {
  const goal = await loadOwnedGoal(user._id, goalId);
  for (const key of ['title', 'description', 'category', 'constraints']) {
    if (input[key] !== undefined) goal[key] = input[key];
  }
  if (input.milestones) {
    for (const patch of input.milestones) {
      const m = goal.milestones.id(patch.id);
      if (!m) throw badRequest('Milestone not found in this goal');
      if (patch.title !== undefined) m.title = patch.title;
      if (patch.description !== undefined) m.description = patch.description;
    }
  }
  if (input.status && input.status !== goal.status) {
    if (input.status === 'completed') {
      const open = await Task.countDocuments({ goalId: goal._id, status: { $ne: 'completed' } });
      if (open > 0)
        throw badRequest('Finish or remove the remaining tasks before completing this goal.');
      goal.completedAt = new Date();
    }
    goal.status = input.status;
    if (input.status === 'active') goal.completedAt = null;
  }
  await goal.save();
  if (input.status === 'active') await syncGoalStatus(goal._id);
  return goal;
}

export async function deleteGoal(user, goalId) {
  const goal = await loadOwnedGoal(user._id, goalId);
  await runAtomic(async (session) => {
    await Task.deleteMany({ goalId: goal._id, userId: user._id }, { session });
    await Goal.deleteOne({ _id: goal._id }, { session });
  });
}

/**
 * Goal status follows its tasks: all done → completed, reopened → active.
 * Archived goals are left alone (archiving is an explicit user choice).
 */
export async function syncGoalStatus(goalId) {
  const goal = await Goal.findById(goalId);
  if (!goal || goal.status === 'archived') return goal;
  const [total, done] = await Promise.all([
    Task.countDocuments({ goalId }),
    Task.countDocuments({ goalId, status: 'completed' }),
  ]);
  const shouldBeCompleted = total > 0 && done === total;
  if (shouldBeCompleted && goal.status !== 'completed') {
    goal.status = 'completed';
    goal.completedAt = new Date();
    await goal.save();
  } else if (!shouldBeCompleted && goal.status === 'completed') {
    goal.status = 'active';
    goal.completedAt = null;
    await goal.save();
  }
  return goal;
}
