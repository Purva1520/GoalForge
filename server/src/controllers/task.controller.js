import * as tasks from '../services/task.service.js';

export async function list(req, res) {
  res.json({ tasks: await tasks.listTasks(req.user, req.validatedQuery ?? {}) });
}

export async function today(req, res) {
  res.json(await tasks.todayView(req.user, { today: req.today }));
}

export async function update(req, res) {
  res.json(await tasks.updateTask(req.user, req.params.id, req.body));
}

export async function remove(req, res) {
  await tasks.deleteTask(req.user, req.params.id);
  res.status(204).end();
}

export async function breakdown(req, res) {
  res.json(await tasks.breakdown(req.user, req.params.id));
}
