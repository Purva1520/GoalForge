import { describe, expect, it } from 'vitest';
import { addDays, diffDays, formatMinutes, relativeDay } from './format.js';
import { packRoadmap } from './schedule.js';

describe('format helpers', () => {
  it('formats minutes', () => {
    expect(formatMinutes(45)).toBe('45m');
    expect(formatMinutes(120)).toBe('2h');
    expect(formatMinutes(135)).toBe('2h 15m');
  });
  it('does calendar maths without timezone drift', () => {
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(diffDays('2026-01-01', '2026-02-01')).toBe(31);
  });
  it('labels relative days', () => {
    expect(relativeDay('2026-01-10', '2026-01-10').label).toBe('Today');
    expect(relativeDay('2026-01-07', '2026-01-10').tone).toBe('danger');
  });
});

describe('packRoadmap (matches server rule)', () => {
  it('keeps each day within the budget', () => {
    const { milestones, endDate } = packRoadmap(
      [{ tasks: [{ estimatedMinutes: 40 }, { estimatedMinutes: 30 }, { estimatedMinutes: 150 }] }],
      { startDate: '2026-01-01', dailyMinutes: 60 },
    );
    expect(milestones[0].tasks.map((t) => t.scheduledDate)).toEqual([
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
    ]);
    expect(endDate).toBe('2026-01-05');
  });
});
