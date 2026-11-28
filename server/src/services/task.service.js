import mongoose from 'mongoose';
import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { badRequest, notFound } from '../utils/errors.js';
import { maxDate, toLocalDate } from '../utils/dates.js';
import { serializeTask, sid } from '../utils/serialize.js';
import { breakdownTask } from './ai.service.js';
import { buildFocus } from './focus.service.js';
import { goalHealth } from './health.service.js';
import { loadOwnedGoal, syncGoalStatus } from './goal.service.js';
import { currentMilestoneId, daysOverdue, minutesCompletedOn } from './progress.service.js';

export async function loadOwnedTask(userId, taskId) {
  if (!mongoose.isValidObjectId(taskId)) throw notFound('Task not found');
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) throw notFound('Task not found');
  return task;
}

export async function listTasks(user, query) {
  const filter = { userId: user._id };
  if (query.goalId) filter.goalId = query.goalId;
  if (query.status) filter.status = query.status;
  if (query.from || query.to) {
    filter.scheduledDate = {};
    if (query.from) filter.scheduledDate.$gte = query.from;
    if (query.to) filter.scheduledDate.$lte = query.to;
  }
  const tasks = await Task.find(filter).sort({ scheduledDate: 1, order: 1 }).limit(500).lean();
  return tasks.map(serializeTask);
}

export async function createTask(user, goalId, input, { today }) {
  const goal = await loadOwnedGoal(user._id, goalId);
  const milestone = goal.milestones.id(input.milestoneId);
  if (!milestone) throw badRequest('Milestone not found in this goal');
  const last = await Task.findOne({ goalId: goal._id, milestoneId: milestone._id })
    .sort({ order: -1 })
    .lean();
  const lastScheduled = await Task.findOne({
    goalId: goal._id,
    milestoneId: milestone._id,
    status: { $ne: 'completed' },
  })
    .sort({ scheduledDate: -1 })
    .lean();
  const task = await Task.create({
    userId: user._id,
    goalId: goal._id,
    milestoneId: milestone._id,
    title: input.title,
    description: input.description,
    completionCriteria: input.completionCriteria,
    estimatedMinutes: input.estimatedMinutes,
    priority: input.priority,
    scheduledDate: input.scheduledDate ?? maxDate(today, lastScheduled?.scheduledDate ?? today),
    order: (last?.order ?? 0) + 1,
  });
  await syncGoalStatus(goal._id);
  return serializeTask(task);
}

export async function updateTask(user, taskId, input) {
  const task = await loadOwnedTask(user._id, taskId);
  if (input.milestoneId && String(input.milestoneId) !== String(task.milestoneId)) {
    const goal = await Goal.findOne({ _id: task.goalId, userId: user._id }, { milestones: 1 });
    if (!goal?.milestones.id(input.milestoneId))
      throw badRequest('Milestone not found in this goal');
    task.milestoneId = input.milestoneId;
  }
  for (const key of [
    'title',
    'description',
    'completionCriteria',
    'priority',
    'estimatedMinutes',
    'scheduledDate',
  ]) {
    if (input[key] !== undefined) task[key] = input[key];
  }
  if (input.checklist) task.checklist = input.checklist;
  if (input.status && input.status !== task.status) {
    task.status = input.status;
    // completedAt is the single source of truth for activity, streaks and analytics.
    task.completedAt = input.status === 'completed' ? new Date() : null;
  }
  await task.save();
  const goal = await syncGoalStatus(task.goalId);
  return { task: serializeTask(task), goalStatus: goal?.status ?? null };
}

export async function deleteTask(user, taskId) {
  const task = await loadOwnedTask(user._id, taskId);
  await task.deleteOne();
  await syncGoalStatus(task.goalId);
}

export async function breakdown(user, taskId) {
  const task = await loadOwnedTask(user._id, taskId);
  if (task.status === 'completed') throw badRequest('This task is already completed.');
  const goal = await Goal.findOne(
    { _id: task.goalId, userId: user._id },
    { title: 1, experienceLevel: 1 },
  ).lean();
  const result = await breakdownTask({ task, goal });
  return { ...result, taskId: sid(task) };
}

/** Everything the Today page needs, computed from stored data in one pass. */
export async function todayView(user, { today }) {
  const goals = await Goal.find({ userId: user._id, status: 'active' }).lean();
  const goalIds = goals.map((g) => g._id);
  const tasks = await Task.find({ userId: user._id, goalId: { $in: goalIds } })
    .sort({ order: 1 })
    .lean();
  const toLocal = (d) => toLocalDate(d, user.timezone);

  const healthByGoal = new Map();
  const completedTodayByGoal = new Map();
  const goalMeta = new Map();
  for (const g of goals) {
    const list = tasks.filter((t) => sid(t.goalId) === sid(g));
    healthByGoal.set(sid(g), goalHealth({ goal: g, tasks: list, today }).status);
    completedTodayByGoal.set(sid(g), minutesCompletedOn(list, today, toLocal));
    const current = currentMilestoneId(g.milestones, list);
    goalMeta.set(sid(g), {
      id: sid(g),
      title: g.title,
      category: g.category,
      dailyAvailableMinutes: g.dailyAvailableMinutes,
      currentMilestone: g.milestones.find((m) => sid(m) === current)?.title ?? null,
      milestones: new Map(g.milestones.map((m) => [sid(m), m.title])),
    });
  }

  const focus = buildFocus({ tasks, goals, today, healthByGoal, completedTodayByGoal });
  const reasonsById = new Map(
    [...focus.focus, ...(focus.recommended ? [focus.recommended] : [])].map((c) => [
      sid(c.task),
      c,
    ]),
  );
  const focusIds = new Set(focus.focus.map((c) => sid(c.task)));

  const decorate = (t) => {
    const meta = goalMeta.get(sid(t.goalId));
    const c = reasonsById.get(sid(t));
    return {
      ...serializeTask(t),
      goalTitle: meta?.title ?? '',
      milestoneTitle: meta?.milestones.get(sid(t.milestoneId)) ?? '',
      blocked: focus.blockedIds.has(sid(t)),
      blockedBy: focus.blockedIds.has(sid(t)) ? meta?.currentMilestone : null,
      inFocus: focusIds.has(sid(t)),
      daysOverdue: daysOverdue(t, today),
      score: c?.score ?? null,
      reasons: c?.reasons ?? [],
    };
  };

  const open = tasks.filter((t) => t.status !== 'completed');
  return {
    date: today,
    recommended: focus.recommended ? decorate(focus.recommended.task) : null,
    focus: focus.focus.map((c) => decorate(c.task)),
    today: open.filter((t) => t.scheduledDate === today).map(decorate),
    overdue: open
      .filter((t) => t.scheduledDate < today)
      .sort((a, b) => (a.scheduledDate < b.scheduledDate ? -1 : 1))
      .map(decorate),
    completedToday: tasks
      .filter((t) => t.status === 'completed' && t.completedAt && toLocal(t.completedAt) === today)
      .sort((a, b) => b.completedAt - a.completedAt)
      .map(decorate),
    capacity: focus.capacity,
    goals: [...goalMeta.values()].map(({ milestones: _m, ...g }) => ({
      ...g,
      health: healthByGoal.get(g.id),
    })),
  };
}
