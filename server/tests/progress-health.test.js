import { describe, expect, it } from 'vitest';
import {
  goalProgress,
  milestoneProgress,
  overdueTasks,
  remainingEffort,
} from '../src/services/progress.service.js';
import { goalHealth } from '../src/services/health.service.js';
import { computeStreaks, completionsByDay, heatmap } from '../src/services/analytics.service.js';

const t = (over = {}) => ({
  status: 'pending',
  estimatedMinutes: 60,
  scheduledDate: '2026-01-10',
  milestoneId: 'm1',
  checklist: [],
  ...over,
});

describe('goalProgress', () => {
  it('handles an empty goal without dividing by zero', () => {
    expect(goalProgress([])).toMatchObject({ total: 0, completed: 0, percent: 0 });
  });

  it('counts completed tasks only, ignoring checklist items', () => {
    const tasks = [
      t({ status: 'completed' }),
      t({ checklist: [{ done: true }, { done: true }, { done: false }] }),
      t(),
    ];
    const p = goalProgress(tasks);
    expect(p.percent).toBe(33);
    expect(p.total).toBe(3);
  });

  it('reduces remaining effort for partially ticked checklists', () => {
    expect(remainingEffort([t({ checklist: [{ done: true }, { done: false }] })])).toBe(30);
  });

  it('updates when a task is reopened', () => {
    const tasks = [t({ status: 'completed' }), t({ status: 'completed' })];
    expect(goalProgress(tasks).percent).toBe(100);
    tasks[0].status = 'pending';
    expect(goalProgress(tasks).percent).toBe(50);
  });
});

describe('milestoneProgress', () => {
  it('derives milestone status from tasks', () => {
    const ms = [
      { _id: 'm1', title: 'A', order: 1, targetDate: '2026-01-05' },
      { _id: 'm2', title: 'B', order: 2, targetDate: '2026-01-20' },
      { _id: 'm3', title: 'C', order: 3 },
    ];
    const tasks = [
      t({ milestoneId: 'm1', status: 'completed' }),
      t({ milestoneId: 'm2', status: 'in_progress' }),
      t({ milestoneId: 'm2' }),
    ];
    const res = milestoneProgress(ms, tasks, '2026-01-10');
    expect(res.map((m) => m.status)).toEqual(['completed', 'in_progress', 'not_started']);
    expect(res[1].percent).toBe(0);
    expect(res[0].isOverdue).toBe(false);
  });
});

describe('overdueTasks', () => {
  it('finds unfinished tasks scheduled before today only', () => {
    const tasks = [
      t({ scheduledDate: '2026-01-01' }),
      t({ scheduledDate: '2026-01-01', status: 'completed' }),
      t({ scheduledDate: '2026-01-05' }),
      t({ scheduledDate: '2026-01-06' }),
    ];
    expect(overdueTasks(tasks, '2026-01-05')).toHaveLength(1);
  });
});

describe('goalHealth', () => {
  const goal = { status: 'active', targetDate: '2026-01-20', dailyAvailableMinutes: 60 };
  const today = '2026-01-10'; // 11 days left -> 660 available minutes

  it('is On Track with slack and nothing overdue', () => {
    const h = goalHealth({ goal, tasks: [t({ scheduledDate: '2026-01-12' })], today });
    expect(h.status).toBe('on_track');
    expect(h.reasons[0]).toMatch(/available/);
  });

  it('is At Risk with an overdue task', () => {
    const h = goalHealth({ goal, tasks: [t({ scheduledDate: '2026-01-09' }), t()], today });
    expect(h.status).toBe('at_risk');
    expect(h.reasons[0]).toMatch(/overdue/);
  });

  it('is At Risk when remaining work nearly fills the time left', () => {
    const tasks = Array.from({ length: 10 }, () => t({ scheduledDate: '2026-01-15' }));
    expect(goalHealth({ goal, tasks, today }).status).toBe('at_risk');
  });

  it('is Behind Schedule when the work cannot fit before the deadline', () => {
    const tasks = Array.from({ length: 12 }, () => t({ scheduledDate: '2026-01-15' }));
    const h = goalHealth({ goal, tasks, today });
    expect(h.status).toBe('behind');
    expect(h.reasons[0]).toMatch(/only/);
  });

  it('is Behind Schedule when the deadline has passed', () => {
    const h = goalHealth({ goal: { ...goal, targetDate: '2026-01-05' }, tasks: [t()], today });
    expect(h.status).toBe('behind');
  });

  it('is Completed when every task is done', () => {
    expect(goalHealth({ goal, tasks: [t({ status: 'completed' })], today }).status).toBe(
      'completed',
    );
  });
});

describe('streaks', () => {
  it('counts consecutive days ending today', () => {
    const s = computeStreaks(['2026-01-08', '2026-01-09', '2026-01-10'], '2026-01-10');
    expect(s).toEqual({ current: 3, longest: 3, activeToday: true });
  });

  it('keeps the streak alive from yesterday until today ends', () => {
    expect(computeStreaks(['2026-01-08', '2026-01-09'], '2026-01-10').current).toBe(2);
  });

  it('resets after a missed day but remembers the longest', () => {
    const s = computeStreaks(
      ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-05', '2026-01-08'],
      '2026-01-10',
    );
    expect(s.current).toBe(0);
    expect(s.longest).toBe(3);
  });

  it('uses the user’s local calendar date', () => {
    // 2026-01-10T02:00Z is still Jan 9 in New York
    const byDay = completionsByDay(
      [{ status: 'completed', completedAt: new Date('2026-01-10T02:00:00Z') }],
      'America/New_York',
    );
    expect([...byDay.keys()]).toEqual(['2026-01-09']);
  });

  it('builds a 12-week heatmap aligned to Monday', () => {
    const h = heatmap(new Map([['2026-01-10', 2]]), '2026-01-10');
    expect(h.days).toHaveLength(84);
    expect(new Date(`${h.start}T00:00:00Z`).getUTCDay()).toBe(1);
    expect(h.max).toBe(2);
  });
});
