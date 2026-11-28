import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { unauthorized } from '../utils/errors.js';
import { todayIn } from '../utils/dates.js';

export const AUTH_COOKIE = 'gf_token';

export function cookieOptions() {
  return {
    httpOnly: true,
    // Cross-site deployments (Vercel frontend + Render API) need SameSite=None; Secure.
    sameSite: env.isProd ? 'none' : 'lax',
    secure: env.isProd,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
}

/** Requires a valid session cookie; attaches req.user and req.today (user's local date). */
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE];
  if (!token) return next(unauthorized());
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    return next(unauthorized('Your session has expired. Please log in again.'));
  }
  if (!mongoose.isValidObjectId(payload.sub)) return next(unauthorized());
  const user = await User.findById(payload.sub);
  if (!user) return next(unauthorized());
  req.user = user;
  req.today = todayIn(user.timezone);
  next();
}
