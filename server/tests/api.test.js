import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Task } from '../src/models/Task.js';
import { addDays, todayIn } from '../src/utils/dates.js';
import { startDb, stopDb } from './helpers/db.js';

const app = createApp();
const H = { 'X-Requested-With': 'GoalForge' };
const today = todayIn('UTC');

async function registerAgent(email) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/register')
    .set(H)
    .send({ name: 'Test User', email, password: 'password123', timezone: 'UTC' });
  expect(res.status).toBe(201);
  return agent;
}

const goalInput = {
  title: 'Learn Java DSA',
  description: 'Arrays to graphs',
  category: 'learning',
  targetDate: addDays(today, 30),
  dailyAvailableMinutes: 90,
  experienceLevel: 'beginner',
  constraints: '',
};

async function createGoal(agent) {
  const preview = await agent.post('/api/ai/generate-roadmap').set(H).send(goalInput);
  expect(preview.status).toBe(200);
  const res = await agent
    .post('/api/goals')
    .set(H)
    .send({
      ...goalInput,
      summary: preview.body.summary,
      strategy: preview.body.strategy,
      aiSource: preview.body.source,
      milestones: preview.body.milestones,
    });
  expect(res.status).toBe(201);
  return res.body.goal;
}

beforeAll(startDb);
afterAll(stopDb);

describe('authentication', () => {
  it('registers, reads the session, logs out and logs back in', async () => {
    const agent = await registerAgent('alice@example.com');
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ email: 'alice@example.com', name: 'Test User' });
    expect(me.body.user.passwordHash).toBeUndefined();

    await agent.post('/api/auth/logout').set(H).expect(200);
    await agent.get('/api/auth/me').expect(401);

    const login = await agent
      .post('/api/auth/login')
      .set(H)
      .send({ email: 'ALICE@example.com', password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.headers['set-cookie'][0]).toMatch(/gf_token=.*HttpOnly/i);
    await agent.get('/api/auth/me').expect(200);
  });

  it('rejects duplicate emails, bad passwords and invalid input', async () => {
    const dup = await request(app)
      .post('/api/auth/register')
      .set(H)
      .send({ name: 'Dup', email: 'alice@example.com', password: 'password123' });
    expect(dup.status).toBe(409);

    const bad = await request(app)
      .post('/api/auth/login')
      .set(H)
      .send({ email: 'alice@example.com', password: 'wrong-pass' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.message).toBe('Incorrect email or password.');

    const invalid = await request(app)
      .post('/api/auth/register')
      .set(H)
      .send({ name: '', email: 'x', password: '1' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details).toHaveProperty('email');
  });

  it('requires the CSRF header on state-changing requests', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@example.com', password: 'password123' });
    expect(res.status).toBe(403);
  });

  it('blocks protected endpoints without a session', async () => {
    await request(app).get('/api/goals').expect(401);
    await request(app).get('/api/tasks/today').expect(401);
    await request(app).get('/api/analytics/overview').expect(401);
  });
});

describe('goal lifecycle', () => {
  let agent;
  let goal;

  beforeAll(async () => {
    agent = await registerAgent('bob@example.com');
    goal = await createGoal(agent);
  });

  it('saves the roadmap with server-assigned dates and derived progress', () => {
    expect(goal.aiSource).toBe('mock');
    expect(goal.milestones.length).toBeGreaterThanOrEqual(2);
    expect(goal.tasks.length).toBeGreaterThan(5);
    expect(goal.tasks.every((t) => t.scheduledDate >= today)).toBe(true);
    expect(goal.progress.percent).toBe(0);
    expect(goal.health.status).toBeDefined();
  });

  it('completes and reopens a task, updating progress and completedAt', async () => {
    const t = goal.tasks.find((x) => x.milestoneId === goal.milestones[0].id);
    const done = await agent.patch(`/api/tasks/${t.id}`).set(H).send({ status: 'completed' });
    expect(done.status).toBe(200);
    expect(done.body.task.completedAt).toBeTruthy();

    let detail = await agent.get(`/api/goals/${goal.id}`);
    expect(detail.body.goal.progress.completed).toBe(1);
    expect(detail.body.goal.milestones[0].status).toBe('in_progress');

    const reopened = await agent.patch(`/api/tasks/${t.id}`).set(H).send({ status: 'pending' });
    expect(reopened.body.task.completedAt).toBeNull();
    detail = await agent.get(`/api/goals/${goal.id}`);
    expect(detail.body.goal.progress.completed).toBe(0);
  });

  it('creates, edits and deletes a task', async () => {
    const created = await agent
      .post(`/api/goals/${goal.id}/tasks`)
      .set(H)
      .send({ milestoneId: goal.milestones[0].id, title: 'Extra practice', estimatedMinutes: 25 });
    expect(created.status).toBe(201);
    const edited = await agent
      .patch(`/api/tasks/${created.body.task.id}`)
      .set(H)
      .send({ title: 'Extra practice!', priority: 'high' });
    expect(edited.body.task).toMatchObject({ title: 'Extra practice!', priority: 'high' });
    await agent.delete(`/api/tasks/${created.body.task.id}`).set(H).expect(204);
  });

  it('stores an accepted breakdown as a checklist without changing task counts', async () => {
    const t = goal.tasks[1];
    const br = await agent.post(`/api/tasks/${t.id}/breakdown`).set(H);
    expect(br.status).toBe(200);
    expect(br.body.source).toBe('mock');
    expect(br.body.steps.length).toBeGreaterThanOrEqual(2);
    const saved = await agent
      .patch(`/api/tasks/${t.id}`)
      .set(H)
      .send({ checklist: br.body.steps.map((s) => ({ ...s, done: false })) });
    expect(saved.body.task.checklist).toHaveLength(br.body.steps.length);
    expect(saved.body.task.status).toBe('pending');
    const detail = await agent.get(`/api/goals/${goal.id}`);
    expect(detail.body.goal.progress.total).toBe(goal.tasks.length);
  });

  it('serves the Today view with a recommendation', async () => {
    const res = await agent.get('/api/tasks/today');
    expect(res.status).toBe(200);
    expect(res.body.recommended).toBeTruthy();
    expect(res.body.capacity.totalMinutes).toBe(90);
  });

  it('marks the goal completed when every task is done, and reopens it', async () => {
    const g2 = await createGoal(agent);
    await Task.updateMany({ goalId: g2.id }, { status: 'completed', completedAt: new Date() });
    const last = g2.tasks.at(-1);
    await agent.patch(`/api/tasks/${last.id}`).set(H).send({ status: 'pending' });
    const res = await agent.patch(`/api/tasks/${last.id}`).set(H).send({ status: 'completed' });
    expect(res.body.goalStatus).toBe('completed');
    const reopen = await agent
      .patch(`/api/tasks/${last.id}`)
      .set(H)
      .send({ status: 'in_progress' });
    expect(reopen.body.goalStatus).toBe('active');
    await agent.delete(`/api/goals/${g2.id}`).set(H).expect(204);
    expect(await Task.countDocuments({ goalId: g2.id })).toBe(0);
  });
});

describe('ownership', () => {
  it('returns 404 for another user’s goals and tasks', async () => {
    const owner = await registerAgent('owner@example.com');
    const goal = await createGoal(owner);
    const intruder = await registerAgent('intruder@example.com');

    await intruder.get(`/api/goals/${goal.id}`).expect(404);
    await intruder.patch(`/api/goals/${goal.id}`).set(H).send({ title: 'Hacked goal' }).expect(404);
    await intruder.delete(`/api/goals/${goal.id}`).set(H).expect(404);
    await intruder
      .patch(`/api/tasks/${goal.tasks[0].id}`)
      .set(H)
      .send({ status: 'completed' })
      .expect(404);
    await intruder.post(`/api/tasks/${goal.tasks[0].id}/breakdown`).set(H).expect(404);
    await intruder.post(`/api/goals/${goal.id}/adaptation/preview`).set(H).send({}).expect(404);
    const list = await intruder.get('/api/goals');
    expect(list.body.goals).toHaveLength(0);
    await owner.get(`/api/goals/${goal.id}`).expect(200);
  });
});

describe('adaptive replanning', () => {
  let agent;
  let goal;

  beforeAll(async () => {
    agent = await registerAgent('carol@example.com');
    goal = await createGoal(agent);
    // Simulate falling behind: push the first three tasks into the past, complete one older task.
    const [a, b, c, d] = goal.tasks;
    await Task.updateOne(
      { _id: a.id },
      {
        scheduledDate: addDays(today, -4),
        status: 'completed',
        completedAt: new Date(Date.now() - 4 * 864e5),
      },
    );
    await Task.updateOne({ _id: b.id }, { scheduledDate: addDays(today, -3) });
    await Task.updateOne({ _id: c.id }, { scheduledDate: addDays(today, -2) });
    await Task.updateOne({ _id: d.id }, { scheduledDate: addDays(today, -1) });
  });

  it('previews without writing, then applies after approval', async () => {
    const before = await Task.find({ goalId: goal.id }).lean();
    const preview = await agent
      .post(`/api/goals/${goal.id}/adaptation/preview`)
      .set(H)
      .send({ reason: 'Sick for a few days', dailyMinutes: 120 });
    expect(preview.status).toBe(200);
    const { proposal, fingerprint } = preview.body;
    expect(proposal.overdueCount).toBe(3);
    expect(proposal.rescheduledCount).toBeGreaterThan(0);
    expect(proposal.changes.every((ch) => ch.proposedDate >= today)).toBe(true);
    expect(proposal.changes.map((ch) => ch.taskId)).not.toContain(goal.tasks[0].id);

    const untouched = await Task.find({ goalId: goal.id }).lean();
    expect(untouched.map((t) => t.scheduledDate)).toEqual(before.map((t) => t.scheduledDate));

    const applied = await agent
      .post(`/api/goals/${goal.id}/adaptation/apply`)
      .set(H)
      .send({ fingerprint, reason: 'Sick for a few days', dailyMinutes: 120 });
    expect(applied.status).toBe(200);
    expect(applied.body.goal.dailyAvailableMinutes).toBe(120);
    expect(applied.body.goal.overdueCount).toBe(0);
    expect(applied.body.goal.adaptationHistory[0]).toMatchObject({ reason: 'Sick for a few days' });

    const completed = await Task.findById(goal.tasks[0].id).lean();
    const original = before.find((t) => String(t._id) === goal.tasks[0].id);
    expect(completed.status).toBe('completed');
    expect(completed.scheduledDate).toBe(original.scheduledDate);
    expect(completed.completedAt.getTime()).toBe(original.completedAt.getTime());
  });

  it('rejects applying a stale preview after the plan changed', async () => {
    const preview = await agent.post(`/api/goals/${goal.id}/adaptation/preview`).set(H).send({});
    await agent.patch(`/api/tasks/${goal.tasks[1].id}`).set(H).send({ status: 'completed' });
    const res = await agent
      .post(`/api/goals/${goal.id}/adaptation/apply`)
      .set(H)
      .send({ fingerprint: preview.body.fingerprint });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PLAN_CHANGED');
  });

  it('reports an infeasible deadline and applies AI split suggestions on approval', async () => {
    const tight = await agent
      .post(`/api/goals/${goal.id}/adaptation/preview`)
      .set(H)
      .send({ dailyMinutes: 30, targetDate: addDays(today, 2), includeAiSuggestions: true });
    expect(tight.status).toBe(200);
    expect(tight.body.proposal.feasibility.fits).toBe(false);
    expect(tight.body.proposal.feasibility.recommendedTargetDate).toBeTruthy();
    expect(tight.body.ai.source).toBe('mock');
    const splits = tight.body.ai.suggestions.filter((s) => s.type === 'split');
    expect(splits.length).toBeGreaterThan(0);

    const countBefore = await Task.countDocuments({ goalId: goal.id });
    const apply = await agent.post(`/api/goals/${goal.id}/adaptation/apply`).set(H).send({
      fingerprint: tight.body.fingerprint,
      dailyMinutes: 30,
      targetDate: tight.body.proposal.feasibility.recommendedTargetDate,
      suggestions: splits,
    });
    expect(apply.status).toBe(200);
    expect(await Task.countDocuments({ goalId: goal.id })).toBe(
      countBefore + apply.body.createdTasks,
    );
    expect(apply.body.createdTasks).toBeGreaterThan(0);
  });
});

describe('analytics', () => {
  it('derives metrics only from stored completions', async () => {
    const agent = await registerAgent('dave@example.com');
    const goal = await createGoal(agent);
    let res = await agent.get('/api/analytics/overview');
    expect(res.body.tasks.completed).toBe(0);
    expect(res.body.streak.current).toBe(0);

    await agent.patch(`/api/tasks/${goal.tasks[0].id}`).set(H).send({ status: 'completed' });
    res = await agent.get('/api/analytics/overview');
    expect(res.body.tasks.completed).toBe(1);
    expect(res.body.streak).toMatchObject({ current: 1, activeToday: true });
    expect(res.body.last7Days.at(-1)).toEqual({ date: today, count: 1 });

    const act = await agent.get('/api/analytics/activity');
    expect(act.body.heatmap.days).toHaveLength(84);
    expect(act.body.heatmap.days.find((d) => d.date === today).count).toBe(1);
  });
});
