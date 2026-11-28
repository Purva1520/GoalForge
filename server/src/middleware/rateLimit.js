import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

const handler = (code, message) => (_req, res) =>
  res.status(429).json({ error: { code, message } });

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.AUTH_RATE_LIMIT_PER_15_MIN,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: handler('RATE_LIMITED', 'Too many attempts. Please wait a few minutes and try again.'),
});

export const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: env.AI_RATE_LIMIT_PER_10_MIN,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => (req.user ? `u:${req.user._id}` : ipKeyGenerator(req.ip)),
  handler: handler(
    'AI_RATE_LIMITED',
    'You have made a lot of AI requests. Please wait a few minutes.',
  ),
});
