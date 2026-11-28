import { Router } from 'express';
import mongoose from 'mongoose';
import * as auth from '../controllers/auth.controller.js';
import * as goals from '../controllers/goal.controller.js';
import * as tasks from '../controllers/task.controller.js';
import * as ai from '../controllers/ai.controller.js';
import * as analytics from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { aiLimiter, authLimiter } from '../middleware/rateLimit.js';
import {
  adaptationApplySchema,
  adaptationPreviewSchema,
  createGoalSchema,
  createTaskSchema,
  generateRoadmapSchema,
  listTasksQuery,
  loginSchema,
  registerSchema,
  updateGoalSchema,
  updateMeSchema,
  updateTaskSchema,
} from '../validators/schemas.js';

const r = Router();

r.get('/health', (_req, res) => {
  const db = ['disconnected', 'connected', 'connecting', 'disconnecting'][
    mongoose.connection.readyState
  ];
  res
    .status(db === 'connected' ? 200 : 503)
    .json({ status: db === 'connected' ? 'ok' : 'degraded', db });
});

// Auth
r.post('/auth/register', authLimiter, validate(registerSchema), auth.register);
r.post('/auth/login', authLimiter, validate(loginSchema), auth.login);
r.post('/auth/logout', auth.logout);
r.get('/auth/me', requireAuth, auth.me);
r.patch('/users/me', requireAuth, validate(updateMeSchema), auth.updateMe);

// Goals
r.get('/goals', requireAuth, goals.list);
r.post('/goals', requireAuth, validate(createGoalSchema), goals.create);
r.get('/goals/:id', requireAuth, goals.detail);
r.patch('/goals/:id', requireAuth, validate(updateGoalSchema), goals.update);
r.delete('/goals/:id', requireAuth, goals.remove);
r.post('/goals/:id/tasks', requireAuth, validate(createTaskSchema), goals.createTask);
r.post(
  '/goals/:id/adaptation/preview',
  requireAuth,
  validate(adaptationPreviewSchema),
  (req, res, next) => (req.body.includeAiSuggestions ? aiLimiter(req, res, next) : next()),
  goals.previewAdaptation,
);
r.post(
  '/goals/:id/adaptation/apply',
  requireAuth,
  validate(adaptationApplySchema),
  goals.applyAdaptation,
);

// Tasks
r.get('/tasks', requireAuth, validate(listTasksQuery, 'query'), tasks.list);
r.get('/tasks/today', requireAuth, tasks.today);
r.patch('/tasks/:id', requireAuth, validate(updateTaskSchema), tasks.update);
r.delete('/tasks/:id', requireAuth, tasks.remove);
r.post('/tasks/:id/breakdown', requireAuth, aiLimiter, tasks.breakdown);

// AI
r.get('/ai/status', requireAuth, ai.status);
r.post(
  '/ai/generate-roadmap',
  requireAuth,
  aiLimiter,
  validate(generateRoadmapSchema),
  ai.generateRoadmap,
);

// Analytics
r.get('/analytics/overview', requireAuth, analytics.overview);
r.get('/analytics/activity', requireAuth, analytics.activity);

export default r;
