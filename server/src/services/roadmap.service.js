import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { badRequest } from '../utils/errors.js';
import { runAtomic } from '../utils/atomic.js';
import { generateRoadmap } from './ai.service.js';
import { scheduleRoadmap } from './scheduler.service.js';

/**
 * Generate a roadmap preview. Nothing is saved: the AI proposes structure, the
 * deterministic scheduler assigns every date, and the user reviews before saving.
 */
export async function previewRoadmap(input, { today }) {
  if (input.targetDate < today) throw badRequest('Target date must be today or later.');
  const { source, model, roadmap, warnings } = await generateRoadmap(input, { startDate: today });
  const scheduled = scheduleRoadmap({
    milestones: roadmap.milestones,
    startDate: today,
    targetDate: input.targetDate,
    dailyMinutes: input.dailyAvailableMinutes,
  });
  return {
    source,
    model,
    warnings,
    startDate: today,
    summary: roadmap.summary,
    strategy: roadmap.strategy,
    milestones: scheduled.milestones,
    feasibility: scheduled.feasibility,
  };
}

/**
 * Persist a reviewed roadmap as a goal + tasks. Dates are re-computed server-side from the
 * submitted (possibly edited) structure — the client never dictates the schedule.
 */
export async function createGoalFromRoadmap(userId, input, { today }) {
  if (input.targetDate < today) throw badRequest('Target date must be today or later.');
  const scheduled = scheduleRoadmap({
    milestones: input.milestones,
    startDate: today,
    targetDate: input.targetDate,
    dailyMinutes: input.dailyAvailableMinutes,
  });

  return runAtomic(async (session) => {
    const [goal] = await Goal.create(
      [
        {
          userId,
          title: input.title,
          description: input.description,
          category: input.category,
          experienceLevel: input.experienceLevel,
          startDate: today,
          targetDate: input.targetDate,
          dailyAvailableMinutes: input.dailyAvailableMinutes,
          constraints: input.constraints,
          summary: input.summary,
          strategy: input.strategy,
          aiSource: input.aiSource,
          milestones: scheduled.milestones.map((m) => ({
            title: m.title,
            description: m.description,
            order: m.order,
            targetDate: m.targetDate,
          })),
        },
      ],
      { session },
    );

    const docs = [];
    scheduled.milestones.forEach((m, mi) => {
      const milestoneId = goal.milestones[mi]._id;
      m.tasks.forEach((t, ti) =>
        docs.push({
          userId,
          goalId: goal._id,
          milestoneId,
          title: t.title,
          description: t.description,
          completionCriteria: t.completionCriteria,
          priority: t.priority,
          estimatedMinutes: t.estimatedMinutes,
          scheduledDate: t.scheduledDate,
          order: ti + 1,
        }),
      );
    });
    try {
      await Task.insertMany(docs, { session });
    } catch (err) {
      // Without transactions (standalone dev MongoDB), undo the goal so no orphan remains.
      if (!session) await Goal.deleteOne({ _id: goal._id });
      throw err;
    }
    return goal;
  });
}
