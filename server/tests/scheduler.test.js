import { describe, expect, it } from 'vitest';
import {
  minimumDailyMinutesToFit,
  packSequential,
  planFingerprint,
  proposeAdaptation,
  scheduleRoadmap,
  validateSchedule,
} from '../src/services/scheduler.service.js';

const M1 = 'aaaaaaaaaaaaaaaaaaaaaaa1';
const M2 = 'aaaaaaaaaaaaaaaaaaaaaaa2';
const id = (n) => `bbbbbbbbbbbbbbbbbbbbbb${String(n).padStart(2, '0')}`;

function makeGoal(over = {}) {
  return {
    _id: 'cccccccccccccccccccccccc',
    title: 'Test goal',
    status: 'active',
    targetDate: '2026-01-10',
    dailyAvailableMinutes: 60,
    milestones: [
      { _id: M1, title: 'Foundations', order: 1, targetDate: '2026-01-03' },
      { _id: M2, title: 'Practice', order: 2, targetDate: '2026-01-08' },
    ],
    ...over,
  };
}

function task(n, over = {}) {
  return {
    _id: id(n),
    milestoneId: M1,
    title: `Task ${n}`,
    status: 'pending',
    priority: 'medium',
    order: n,
    estimatedMinutes: 30,
    scheduledDate: '2026-01-01',
    checklist: [],
    ...over,
  };
}

describe('packSequential (daily capacity)', () => {
  it('never loads a day beyond the daily budget', () => {
    const items = [40, 30, 20, 60, 10].map((m, i) => ({ id: `t${i}`, minutes: m }));
    const { dates } = packSequential(items, { startDate: '2026-01-01', dailyMinutes: 60 });
    const load = {};
    items.forEach((it) => (load[dates.get(it.id)] = (load[dates.get(it.id)] ?? 0) + it.minutes));
    expect(Object.values(load).every((m) => m <= 60)).toBe(true);
    expect(dates.get('t0')).toBe('2026-01-01');
    expect(dates.get('t1')).toBe('2026-01-02'); // 40 + 30 > 60
    expect(dates.get('t2')).toBe('2026-01-02'); // 30 + 20 = 50
    expect(dates.get('t3')).toBe('2026-01-03');
  });

  it('lets a task longer than a day start on a fresh day and carry over', () => {
    const items = [
      { id: 'a', minutes: 20 },
      { id: 'big', minutes: 150 },
      { id: 'c', minutes: 30 },
    ];
    const { dates, spans, endDate } = packSequential(items, {
      startDate: '2026-01-01',
      dailyMinutes: 60,
    });
    expect(dates.get('big')).toBe('2026-01-02');
    expect(spans.has('big')).toBe(true);
    // 150 = 60 (Jan 2) + 60 (Jan 3) + 30 (Jan 4); c (30) fits the rest of Jan 4
    expect(dates.get('c')).toBe('2026-01-04');
    expect(endDate).toBe('2026-01-04');
  });

  it('counts minutes already completed today against today', () => {
    const { dates } = packSequential([{ id: 'a', minutes: 30 }], {
      startDate: '2026-01-01',
      dailyMinutes: 60,
      firstDayUsedMinutes: 45,
    });
    expect(dates.get('a')).toBe('2026-01-02');
  });
});

describe('validateSchedule', () => {
  it('accepts a packed schedule and rejects an overloaded day', () => {
    const items = [
      { id: 'a', minutes: 40 },
      { id: 'b', minutes: 40 },
    ];
    const { dates } = packSequential(items, { startDate: '2026-01-01', dailyMinutes: 60 });
    const ok = items.map((i) => ({ ...i, date: dates.get(i.id) }));
    expect(validateSchedule(ok, { startDate: '2026-01-01', dailyMinutes: 60 })).toEqual([]);
    const bad = items.map((i) => ({ ...i, date: '2026-01-01' }));
    expect(
      validateSchedule(bad, { startDate: '2026-01-01', dailyMinutes: 60 }).length,
    ).toBeGreaterThan(0);
  });

  it('rejects dates in the past', () => {
    const v = validateSchedule([{ id: 'a', minutes: 10, date: '2025-12-31' }], {
      startDate: '2026-01-01',
      dailyMinutes: 60,
    });
    expect(v[0]).toMatch(/past/);
  });
});

describe('scheduleRoadmap', () => {
  it('assigns dates in milestone order and reports feasibility', () => {
    const res = scheduleRoadmap({
      startDate: '2026-01-01',
      targetDate: '2026-01-02',
      dailyMinutes: 60,
      milestones: [
        { title: 'A', tasks: [{ estimatedMinutes: 60 }] },
        { title: 'B', tasks: [{ estimatedMinutes: 60 }, { estimatedMinutes: 60 }] },
      ],
    });
    expect(res.milestones[0].tasks[0].scheduledDate).toBe('2026-01-01');
    expect(res.milestones[1].tasks[1].scheduledDate).toBe('2026-01-03');
    expect(res.milestones[1].targetDate).toBe('2026-01-03');
    expect(res.feasibility.fits).toBe(false);
    expect(res.feasibility.recommendedTargetDate).toBe('2026-01-03');
    expect(res.feasibility.recommendedDailyMinutes).toBe(120); // tasks are indivisible, so 90 is not enough
  });
});

describe('proposeAdaptation', () => {
  const today = '2026-01-05';

  it('moves overdue work to today or later and never touches completed tasks', () => {
    const tasks = [
      task(1, { status: 'completed', scheduledDate: '2026-01-01', completedAt: new Date() }),
      task(2, { scheduledDate: '2026-01-02' }),
      task(3, { scheduledDate: '2026-01-03' }),
      task(4, { milestoneId: M2, scheduledDate: '2026-01-06' }),
    ];
    const p = proposeAdaptation({ goal: makeGoal(), tasks, today });
    expect(p.changes.map((c) => c.taskId)).not.toContain(id(1));
    expect(p.changes).toHaveLength(3);
    expect(p.changes.every((c) => c.proposedDate >= today)).toBe(true);
    expect(p.overdueCount).toBe(2);
    expect(p.completedTaskCount).toBe(1);
    expect(p.violations).toEqual([]);
    expect(p.feasibility.fits).toBe(true);
    // milestone order respected: milestone 2 work comes after milestone 1 work
    const m1Last = p.changes.filter((c) => c.milestoneId === M1).at(-1).proposedDate;
    const m2First = p.changes.find((c) => c.milestoneId === M2).proposedDate;
    expect(m2First >= m1Last).toBe(true);
  });

  it('flags an infeasible deadline and recommends an extension and daily time', () => {
    const tasks = Array.from({ length: 10 }, (_, i) => task(i + 1, { estimatedMinutes: 60 }));
    const p = proposeAdaptation({ goal: makeGoal({ targetDate: '2026-01-07' }), tasks, today });
    expect(p.feasibility.fits).toBe(false);
    expect(p.feasibility.projectedEndDate).toBe('2026-01-14');
    expect(p.feasibility.recommendedTargetDate).toBe('2026-01-14');
    expect(p.feasibility.recommendedDailyMinutes).toBe(240);
    expect(p.explanation.join(' ')).toMatch(/past the deadline/);
    expect(p.violations).toEqual([]);
  });

  it('respects a new daily budget and deadline', () => {
    const tasks = Array.from({ length: 4 }, (_, i) => task(i + 1, { estimatedMinutes: 60 }));
    const p = proposeAdaptation({
      goal: makeGoal(),
      tasks,
      today,
      dailyMinutes: 120,
      targetDate: '2026-01-20',
    });
    expect(p.changes.map((c) => c.proposedDate)).toEqual([
      '2026-01-05',
      '2026-01-05',
      '2026-01-06',
      '2026-01-06',
    ]);
    expect(p.dailyMinutes).toBe(120);
    expect(p.targetDate).toBe('2026-01-20');
  });

  it('applies split / simplify / deprioritize suggestions but ignores completed tasks', () => {
    const tasks = [
      task(1, { status: 'completed', completedAt: new Date() }),
      task(2, { estimatedMinutes: 120 }),
      task(3, { estimatedMinutes: 60 }),
      task(4, { priority: 'low' }),
      task(5),
    ];
    const p = proposeAdaptation({
      goal: makeGoal(),
      tasks,
      today,
      suggestions: [
        { type: 'simplify', taskId: id(1), newEstimatedMinutes: 5 }, // completed -> ignored
        {
          type: 'split',
          taskId: id(2),
          parts: [
            { title: 'A', estimatedMinutes: 60 },
            { title: 'B', estimatedMinutes: 60 },
          ],
        },
        { type: 'simplify', taskId: id(3), newEstimatedMinutes: 30 },
        { type: 'deprioritize', taskId: id(4) },
      ],
    });
    expect(p.appliedSuggestions).toHaveLength(3);
    expect(p.changes.filter((c) => c.isNew)).toHaveLength(1);
    expect(p.changes.find((c) => c.taskId === id(3)).proposedMinutes).toBe(30);
    expect(p.changes.at(-1).taskId).toBe(id(4)); // deprioritised goes last in its milestone
    expect(p.changes.some((c) => c.taskId === id(1))).toBe(false);
  });

  it('suggests low-priority tasks to defer when the plan does not fit', () => {
    const tasks = [
      ...Array.from({ length: 5 }, (_, i) => task(i + 1, { estimatedMinutes: 60 })),
      task(6, { priority: 'low', estimatedMinutes: 60 }),
    ];
    const p = proposeAdaptation({ goal: makeGoal({ targetDate: '2026-01-09' }), tasks, today });
    expect(p.feasibility.fits).toBe(false);
    expect(p.deferCandidates.map((d) => d.taskId)).toEqual([id(6)]);
  });
});

describe('planFingerprint', () => {
  it('changes when a task changes', () => {
    const g = makeGoal();
    const a = planFingerprint(g, [task(1)]);
    const b = planFingerprint(g, [task(1, { status: 'completed' })]);
    expect(a).not.toBe(b);
    expect(planFingerprint(g, [task(1)])).toBe(a);
  });
});

describe('minimumDailyMinutesToFit', () => {
  it('returns null when nothing fits even at the maximum', () => {
    const items = [{ id: 'a', minutes: 5000 }];
    expect(
      minimumDailyMinutesToFit(items, { startDate: '2026-01-01', targetDate: '2026-01-02' }),
    ).toBeNull();
  });
});
