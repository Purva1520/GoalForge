import * as goals from '../services/goal.service.js';
import * as roadmap from '../services/roadmap.service.js';
import * as adaptation from '../services/adaptation.service.js';
import * as tasks from '../services/task.service.js';

export async function list(req, res) {
  const status = ['active', 'completed', 'archived'].includes(req.query.status)
    ? req.query.status
    : undefined;
  res.json({ goals: await goals.listGoals(req.user, { today: req.today, status }) });
}

export async function create(req, res) {
  const goal = await roadmap.createGoalFromRoadmap(req.user._id, req.body, { today: req.today });
  res
    .status(201)
    .json({ goal: await goals.getGoalDetail(req.user, goal._id, { today: req.today }) });
}

export async function detail(req, res) {
  res.json({ goal: await goals.getGoalDetail(req.user, req.params.id, { today: req.today }) });
}

export async function update(req, res) {
  await goals.updateGoal(req.user, req.params.id, req.body);
  res.json({ goal: await goals.getGoalDetail(req.user, req.params.id, { today: req.today }) });
}

export async function remove(req, res) {
  await goals.deleteGoal(req.user, req.params.id);
  res.status(204).end();
}

export async function createTask(req, res) {
  res.status(201).json({
    task: await tasks.createTask(req.user, req.params.id, req.body, { today: req.today }),
  });
}

export async function previewAdaptation(req, res) {
  res.json(
    await adaptation.previewAdaptation(req.user, req.params.id, req.body, { today: req.today }),
  );
}

export async function applyAdaptation(req, res) {
  const result = await adaptation.applyAdaptation(req.user, req.params.id, req.body, {
    today: req.today,
  });
  res.json({
    ...result,
    goal: await goals.getGoalDetail(req.user, req.params.id, { today: req.today }),
  });
}
