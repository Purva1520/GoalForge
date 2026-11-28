import { describe, expect, it } from 'vitest';
import { buildFocus } from '../src/services/focus.service.js';

const goal = {
  _id: 'g1',
  dailyAvailableMinutes: 60,
  milestones: [
    { _id: 'm1', order: 1, title: 'First' },
    { _id: 'm2', order: 2, title: 'Second' },
  ],
};
const t = (id, over = {}) => ({
  _id: id,
  goalId: 'g1',
  milestoneId: 'm1',
  status: 'pending',
  priority: 'medium',
  estimatedMinutes: 30,
  scheduledDate: '2026-01-10',
  order: 1,
  ...over,
});

describe('buildFocus', () => {
  const today = '2026-01-10';

  it('recommends overdue high-priority work first and explains why', () => {
    const tasks = [t('a'), t('b', { scheduledDate: '2026-01-08', priority: 'high' })];
    const res = buildFocus({ tasks, goals: [goal], today });
    expect(String(res.recommended.task._id)).toBe('b');
    expect(res.recommended.reasons).toContain('Overdue by 2 days');
    expect(res.recommended.reasons).toContain('High priority');
  });

  it('never recommends tasks from a later milestone while earlier work remains', () => {
    const tasks = [
      t('early', { scheduledDate: '2026-01-12', priority: 'low' }),
      t('later', { milestoneId: 'm2', scheduledDate: '2026-01-08', priority: 'high' }),
    ];
    const res = buildFocus({ tasks, goals: [goal], today });
    expect(String(res.recommended.task._id)).toBe('early');
    expect(res.blockedIds.has('later')).toBe(true);
    expect(res.focus.map((c) => c.task._id)).not.toContain('later');
  });

  it('keeps the focus list within the daily time budget', () => {
    const tasks = [
      t('a', { estimatedMinutes: 40 }),
      t('b', { estimatedMinutes: 40 }),
      t('c', { estimatedMinutes: 20 }),
    ];
    const res = buildFocus({ tasks, goals: [goal], today });
    expect(res.capacity.focusMinutes).toBeLessThanOrEqual(60);
    expect(res.focus.map((c) => c.task._id)).toEqual(['a', 'c']);
  });

  it('subtracts minutes already completed today', () => {
    const tasks = [t('a', { estimatedMinutes: 40 })];
    const res = buildFocus({
      tasks,
      goals: [goal],
      today,
      completedTodayByGoal: new Map([['g1', 30]]),
    });
    expect(res.focus).toHaveLength(0);
    expect(res.recommended).not.toBeNull();
  });
});
