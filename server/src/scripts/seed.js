/**
 * Optional demo data. Creates (or resets) ONE demo account with three goals and a few
 * weeks of completion history, so the dashboard and analytics have something to show.
 *
 *   npm run seed            → demo@goalforge.test / demo-password-123
 *
 * Only the demo account's own data is touched. Refuses to run with NODE_ENV=production.
 */
import bcrypt from 'bcrypt';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Goal } from '../models/Goal.js';
import { Task } from '../models/Task.js';
import { addDays, todayIn } from '../utils/dates.js';
import { mockRoadmap } from '../services/mockAi.js';
import { sanitizeRoadmap } from '../services/ai.service.js';
import { scheduleRoadmap } from '../services/scheduler.service.js';

const DEMO = { name: 'Demo User', email: 'demo@goalforge.test', password: 'demo-password-123' };

// Deterministic pseudo-random so every seed run produces the same history.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

async function createGoal(user, today, spec) {
  const startDate = addDays(today, -spec.startedDaysAgo);
  const input = {
    title: spec.title,
    description: spec.description,
    category: spec.category,
    targetDate: addDays(startDate, spec.durationDays - 1),
    dailyAvailableMinutes: spec.daily,
    experienceLevel: spec.level,
    constraints: spec.constraints ?? '',
  };
  const { roadmap } = sanitizeRoadmap(mockRoadmap(input, { startDate }));
  const scheduled = scheduleRoadmap({
    milestones: roadmap.milestones,
    startDate,
    targetDate: input.targetDate,
    dailyMinutes: input.dailyAvailableMinutes,
  });

  const goal = await Goal.create({
    userId: user._id,
    ...input,
    startDate,
    summary: roadmap.summary,
    strategy: roadmap.strategy,
    aiSource: 'mock',
    milestones: scheduled.milestones.map((m) => ({
      title: m.title,
      description: m.description,
      order: m.order,
      targetDate: m.targetDate,
    })),
  });

  const rand = rng(spec.seed);
  const docs = [];
  scheduled.milestones.forEach((m, mi) => {
    m.tasks.forEach((t, ti) => {
      let status = 'pending';
      let completedAt = null;
      if (t.scheduledDate < today && rand() < spec.completionRate) {
        status = 'completed';
        // Sometimes finished a day late; time of day varies.
        const lag = rand() < 0.2 ? 1 : 0;
        const day =
          addDays(t.scheduledDate, lag) <= today ? addDays(t.scheduledDate, lag) : t.scheduledDate;
        completedAt = new Date(
          `${day}T${String(9 + Math.floor(rand() * 10)).padStart(2, '0')}:15:00Z`,
        );
      } else if (t.scheduledDate === today && rand() < 0.4) {
        status = 'in_progress';
      }
      docs.push({
        userId: user._id,
        goalId: goal._id,
        milestoneId: goal.milestones[mi]._id,
        title: t.title,
        description: t.description,
        completionCriteria: t.completionCriteria,
        priority: t.priority,
        estimatedMinutes: t.estimatedMinutes,
        scheduledDate: t.scheduledDate,
        order: ti + 1,
        status,
        completedAt,
      });
    });
  });
  if (spec.completeAll) {
    docs.forEach((d, i) => {
      d.status = 'completed';
      d.completedAt ??= new Date(
        `${d.scheduledDate}T${String(10 + (i % 8)).padStart(2, '0')}:00:00Z`,
      );
    });
    goal.status = 'completed';
    goal.completedAt = docs.reduce(
      (max, d) => (d.completedAt > max ? d.completedAt : max),
      new Date(0),
    );
    await goal.save();
  }
  await Task.insertMany(docs);
  return { goal, tasks: docs.length, done: docs.filter((d) => d.status === 'completed').length };
}

async function main() {
  if (env.isProd && !process.argv.includes('--force')) {
    console.error(
      'Refusing to seed with NODE_ENV=production (pass --force if you really mean it).',
    );
    process.exit(1);
  }
  await connectDB(env.MONGODB_URI);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const today = todayIn(timezone);

  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Task.deleteMany({ userId: existing._id });
    await Goal.deleteMany({ userId: existing._id });
    await existing.deleteOne();
  }
  const user = await User.create({
    name: DEMO.name,
    email: DEMO.email,
    passwordHash: await bcrypt.hash(DEMO.password, 12),
    timezone,
    preferences: { theme: 'dark', defaultDailyMinutes: 90 },
  });

  const results = [];
  results.push(
    await createGoal(user, today, {
      title: 'Master Java data structures and algorithms',
      description:
        'Arrays through graphs and dynamic programming, solving medium problems confidently.',
      category: 'learning',
      level: 'beginner',
      daily: 120,
      durationDays: 60,
      startedDaysAgo: 24,
      completionRate: 0.93,
      seed: 7,
      constraints: 'Weekdays after work; prefer practice over long videos.',
    }),
  );
  results.push(
    await createGoal(user, today, {
      title: 'Build a personal portfolio website',
      description: 'Responsive site with projects, about page and contact form, deployed publicly.',
      category: 'project',
      level: 'intermediate',
      daily: 60,
      durationDays: 16,
      startedDaysAgo: 11,
      completionRate: 0.55,
      seed: 21,
    }),
  );
  results.push(
    await createGoal(user, today, {
      title: 'Build a focused morning routine',
      description: 'Wake up consistently, plan the day and protect a deep-work block.',
      category: 'productivity',
      level: 'beginner',
      daily: 30,
      durationDays: 21,
      startedDaysAgo: 70,
      completionRate: 1,
      completeAll: true,
      seed: 3,
    }),
  );

  console.log(`Seeded demo account (${timezone}, today ${today}):`);
  for (const r of results) console.log(`  • ${r.goal.title}: ${r.done}/${r.tasks} tasks completed`);
  console.log(`\nLog in with ${DEMO.email} / ${DEMO.password}`);
  await disconnectDB();
}

main().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
