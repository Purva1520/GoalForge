import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie auth: state-changing requests must carry a custom header
 * (which browsers only send cross-origin after a CORS preflight our allow-list approves)
 * and, when present, an Origin from the allow-list.
 */
export function csrfGuard(req, _res, next) {
  if (SAFE.has(req.method)) return next();
  if (req.get('X-Requested-With') !== 'GoalForge') {
    return next(new AppError(403, 'Missing CSRF header', { code: 'CSRF' }));
  }
  const origin = req.get('Origin');
  if (origin && !env.clientOrigins.includes(origin)) {
    return next(new AppError(403, 'Origin not allowed', { code: 'CSRF' }));
  }
  next();
}
