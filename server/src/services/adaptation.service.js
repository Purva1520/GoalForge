import { Task } from '../models/Task.js';
import { badRequest, conflict } from '../utils/errors.js';
import { runAtomic } from '../utils/atomic.js';
import { toLocalDate } from '../utils/dates.js';
import { sid } from '../utils/serialize.js';
import { suggestAdaptations } from './ai.service.js';
import { loadOwnedGoal } from './goal.service.js';
import { isDone, minutesCompletedOn } from './progress.service.js';
import { planFingerprint, proposeAdaptation, sequenceTasks } from './scheduler.service.js';

async function loadPlan(user, goalId) {
  const goal = await loadOwnedGoal(user._id, goalId);
  if (goal.status !== 'active') throw badRequest('Only active goals can be adapted.');
  const tasks = await Task.find({ goalId: goal._id, userId: user._id }).sort({ order: 1 }).lean();
  return { goal, tasks };
}

function buildProposal({ goal, tasks, today, user, input }) {
  const completedTodayMinutes = minutesCompletedOn(tasks, today, (d) =>
    toLocalDate(d, user.timezone),
  );
  const targetDate = input.targetDate ?? goal.targetDate;
  if (targetDate < today) throw badRequest('The new deadline must be today or later.');
  return proposeAdaptation({
    goal,
    tasks,
    today,
    dailyMinutes: input.dailyMinutes ?? goal.dailyAvailableMinutes,
    targetDate,
    completedTodayMinutes,
    suggestions: input.suggestions ?? [],
  });
}

/** Build a preview. Optionally asks AI for simplification suggestions (never auto-applied). */
export async function previewAdaptation(user, goalId, input, { today }) {
  const { goal, tasks } = await loadPlan(user, goalId);
  const proposal = buildProposal({ goal, tasks, today, user, input });

  let ai = null;
  if (input.includeAiSuggestions) {
    const unfinished = tasks.filter((t) => !isDone(t));
    ai = await suggestAdaptations({
      goal,
      unfinishedTasks: sequenceTasks(unfinished, goal.milestones),
      feasibility: proposal.feasibility,
      dailyMinutes: proposal.dailyMinutes,
      reason: input.reason,
    });
  }

  return {
    fingerprint: planFingerprint(goal, tasks),
    goal: {
      id: sid(goal),
      title: goal.title,
      targetDate: goal.targetDate,
      dailyAvailableMinutes: goal.dailyAvailableMinutes,
    },
    proposal,
    ai,
  };
}

/**
 * Apply an adaptation the user approved. The plan is recomputed from current data and
 * must match the fingerprint the preview was built from; otherwise 409 so the user can
 * re-review. Completed tasks are never written.
 */
export async function applyAdaptation(user, goalId, input, { today }) {
  const { goal, tasks } = await loadPlan(user, goalId);
  if (planFingerprint(goal, tasks) !== input.fingerprint) {
    throw conflict(
      'The plan changed since this preview was generated. Review the new preview.',
      'PLAN_CHANGED',
    );
  }
  const proposal = buildProposal({ goal, tasks, today, user, input });
  if (proposal.violations.length) {
    throw badRequest('The proposed schedule failed validation.', proposal.violations);
  }

  const byId = new Map(tasks.map((t) => [sid(t), t]));
  const completedIds = new Set(tasks.filter(isDone).map((t) => sid(t)));
  // Order inside each milestone: unfinished work follows completed work in the new sequence.
  const nextOrder = new Map();
  for (const t of tasks) {
    const k = sid(t.milestoneId);
    if (isDone(t)) nextOrder.set(k, Math.max(nextOrder.get(k) ?? 0, t.order ?? 0));
  }
  const suggestionByTask = new Map(proposal.appliedSuggestions.map((s) => [String(s.taskId), s]));

  const updates = [];
  const inserts = [];
  for (const c of proposal.changes) {
    if (completedIds.has(c.taskId))
      throw new Error('Invariant violated: completed task in proposal');
    const order = (nextOrder.get(c.milestoneId) ?? 0) + 1;
    nextOrder.set(c.milestoneId, order);
    if (c.isNew) {
      const parent = byId.get(c.splitFrom);
      inserts.push({
        userId: user._id,
        goalId: goal._id,
        milestoneId: parent.milestoneId,
        title: c.title,
        description: parent.description,
        completionCriteria: '',
        priority: parent.priority,
        estimatedMinutes: c.proposedMinutes,
        scheduledDate: c.proposedDate,
        order,
        status: 'pending',
      });
      continue;
    }
    const set = { scheduledDate: c.proposedDate, order };
    const s = suggestionByTask.get(c.taskId);
    if (s?.type === 'simplify' || s?.type === 'split') {
      set.estimatedMinutes = c.proposedMinutes;
      set.title = c.title;
      set.checklist = [];
    }
    if (s?.type === 'deprioritize') set.priority = 'low';
    updates.push({
      updateOne: {
        // status filter guarantees we never touch a task completed in the meantime
        filter: { _id: c.taskId, userId: user._id, status: { $ne: 'completed' } },
        update: { $set: set },
      },
    });
  }

  const targets = new Map(proposal.milestoneTargets.map((m) => [m.milestoneId, m.proposedDate]));
  const entry = {
    at: new Date(),
    reason: input.reason,
    summary: proposal.explanation.join(' '),
    rescheduledCount: proposal.rescheduledCount,
    previousTargetDate: goal.targetDate,
    newTargetDate: proposal.targetDate,
    previousDailyMinutes: goal.dailyAvailableMinutes,
    newDailyMinutes: proposal.dailyMinutes,
    appliedSuggestions: proposal.appliedSuggestions.length,
  };

  await runAtomic(async (session) => {
    if (updates.length) await Task.bulkWrite(updates, { session, ordered: true });
    if (inserts.length) await Task.insertMany(inserts, { session });
    goal.dailyAvailableMinutes = proposal.dailyMinutes;
    goal.targetDate = proposal.targetDate;
    for (const m of goal.milestones) {
      if (targets.has(sid(m))) m.targetDate = targets.get(sid(m));
    }
    goal.adaptationHistory.push(entry);
    if (goal.adaptationHistory.length > 50)
      goal.adaptationHistory.splice(0, goal.adaptationHistory.length - 50);
    await goal.save({ session });
  });

  return {
    applied: true,
    rescheduledCount: proposal.rescheduledCount,
    createdTasks: inserts.length,
    entry,
  };
}
