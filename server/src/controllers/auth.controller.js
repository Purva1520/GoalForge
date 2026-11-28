import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AUTH_COOKIE, cookieOptions, signToken } from '../middleware/auth.js';
import { AppError, conflict } from '../utils/errors.js';
import { isValidTimeZone } from '../utils/dates.js';

const ROUNDS = env.isTest ? 4 : 12;
// Hash compared against when the email is unknown, so response time doesn't reveal accounts.
const DUMMY_HASH = bcrypt.hashSync('goalforge-dummy-password', ROUNDS);

function setSession(res, user) {
  res.cookie(AUTH_COOKIE, signToken(user._id), cookieOptions());
}

export async function register(req, res) {
  const { name, email, password, timezone } = req.body;
  if (await User.exists({ email }))
    throw conflict('An account with this email already exists.', 'EMAIL_TAKEN');
  const passwordHash = await bcrypt.hash(password, ROUNDS);
  const user = await User.create({
    name,
    email,
    passwordHash,
    timezone: timezone && isValidTimeZone(timezone) ? timezone : 'UTC',
  });
  setSession(res, user);
  res.status(201).json({ user: user.toPublic() });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    throw new AppError(401, 'Incorrect email or password.', { code: 'INVALID_CREDENTIALS' });
  }
  setSession(res, user);
  res.json({ user: user.toPublic() });
}

export function logout(_req, res) {
  const { maxAge: _maxAge, ...opts } = cookieOptions();
  res.clearCookie(AUTH_COOKIE, opts);
  res.json({ ok: true });
}

export function me(req, res) {
  res.json({ user: req.user.toPublic() });
}

export async function updateMe(req, res) {
  const { name, timezone, preferences, currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (name !== undefined) user.name = name;
  if (timezone !== undefined) user.timezone = timezone;
  if (preferences?.theme) user.preferences.theme = preferences.theme;
  if (preferences?.defaultDailyMinutes)
    user.preferences.defaultDailyMinutes = preferences.defaultDailyMinutes;
  if (newPassword) {
    const ok = await bcrypt.compare(currentPassword ?? '', user.passwordHash);
    if (!ok)
      throw new AppError(400, 'Current password is incorrect.', { code: 'INVALID_PASSWORD' });
    user.passwordHash = await bcrypt.hash(newPassword, ROUNDS);
  }
  await user.save();
  res.json({ user: user.toPublic() });
}
