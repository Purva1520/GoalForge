import { afterEach, describe, expect, it } from 'vitest';
import {
  __setAiClientForTests,
  breakdownTask,
  generateRoadmap,
  sanitizeRoadmap,
  suggestAdaptations,
} from '../src/services/ai.service.js';

const input = {
  title: 'Learn Java DSA',
  description: '',
  category: 'learning',
  targetDate: '2026-03-01',
  dailyAvailableMinutes: 120,
  experienceLevel: 'beginner',
  constraints: '',
};

const fakeClient = (...responses) => {
  let i = 0;
  return {
    calls: () => i,
    models: {
      generateContent: async () => {
        const r = responses[Math.min(i, responses.length - 1)];
        i += 1;
        if (r instanceof Error) throw r;
        return { text: typeof r === 'string' ? r : JSON.stringify(r) };
      },
    },
  };
};

const validRoadmap = {
  summary: 'Plan',
  strategy: 'Practice daily',
  milestones: [
    {
      title: 'Basics',
      description: '',
      tasks: [
        {
          title: 'Arrays',
          description: '',
          completionCriteria: 'Solve 3',
          estimatedMinutes: 45,
          priority: 'HIGH',
        },
      ],
    },
  ],
};

afterEach(() => __setAiClientForTests(null));

describe('mock mode', () => {
  it('returns a clearly labelled mock roadmap', async () => {
    const res = await generateRoadmap(input, { startDate: '2026-01-01' });
    expect(res.source).toBe('mock');
    expect(res.roadmap.milestones.length).toBeGreaterThanOrEqual(2);
    expect(
      res.roadmap.milestones.flatMap((m) => m.tasks).every((t) => t.estimatedMinutes >= 10),
    ).toBe(true);
  });
});

describe('live AI responses are validated', () => {
  it('accepts valid JSON and normalises priority casing', async () => {
    __setAiClientForTests(fakeClient(validRoadmap));
    const res = await generateRoadmap(input, { startDate: '2026-01-01' });
    expect(res.source).toBe('gemini');
    expect(res.roadmap.milestones[0].tasks[0].priority).toBe('high');
  });

  it('retries once on invalid JSON, then succeeds', async () => {
    const fake = fakeClient('not json {', validRoadmap);
    __setAiClientForTests(fake);
    const res = await generateRoadmap(input, { startDate: '2026-01-01' });
    expect(res.roadmap.summary).toBe('Plan');
    expect(fake.calls()).toBe(2);
  });

  it('rejects responses that never match the schema', async () => {
    __setAiClientForTests(fakeClient({ summary: 'x', milestones: 'nope' }));
    await expect(generateRoadmap(input, { startDate: '2026-01-01' })).rejects.toMatchObject({
      status: 502,
      code: 'AI_INVALID_RESPONSE',
    });
  });

  it('maps timeouts and rate limits to friendly errors', async () => {
    const abort = Object.assign(new Error('The operation was aborted'), { name: 'AbortError' });
    __setAiClientForTests(fakeClient(abort));
    await expect(generateRoadmap(input, { startDate: '2026-01-01' })).rejects.toMatchObject({
      code: 'AI_TIMEOUT',
    });
    __setAiClientForTests(
      fakeClient(Object.assign(new Error('Too many requests'), { status: 429 })),
    );
    await expect(generateRoadmap(input, { startDate: '2026-01-01' })).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
    });
  });

  it('clamps breakdown steps to 5 and realistic durations', async () => {
    __setAiClientForTests(
      fakeClient({
        steps: Array.from({ length: 8 }, (_, i) => ({
          title: `S${i}`,
          estimatedMinutes: i === 0 ? 9999 : 12,
        })),
      }),
    );
    const res = await breakdownTask({
      task: { title: 'x', estimatedMinutes: 60 },
      goal: { title: 'g' },
    });
    expect(res.steps).toHaveLength(5);
    expect(res.steps[0].estimatedMinutes).toBe(240);
    expect(res.steps[1].estimatedMinutes).toBe(10);
  });

  it('drops adaptation suggestions that reference unknown tasks', async () => {
    const known = {
      _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
      title: 'Known',
      estimatedMinutes: 90,
      priority: 'medium',
      status: 'pending',
    };
    __setAiClientForTests(
      fakeClient({
        note: 'ok',
        suggestions: [
          {
            type: 'simplify',
            taskId: 'ffffffffffffffffffffffff',
            rationale: 'x',
            newEstimatedMinutes: 10,
          },
          { type: 'simplify', taskId: known._id, rationale: 'trim', newEstimatedMinutes: 45 },
          { type: 'simplify', taskId: known._id, rationale: 'dup', newEstimatedMinutes: 30 },
        ],
      }),
    );
    const res = await suggestAdaptations({
      goal: { title: 'g' },
      unfinishedTasks: [known],
      feasibility: { fits: false, requiredMinutes: 90, availableMinutes: 60 },
      dailyMinutes: 60,
    });
    expect(res.suggestions).toEqual([
      {
        type: 'simplify',
        taskId: known._id,
        rationale: 'trim',
        newTitle: undefined,
        newEstimatedMinutes: 45,
      },
    ]);
  });
});

describe('sanitizeRoadmap', () => {
  it('limits excessive tasks and clamps unrealistic estimates', () => {
    const tasks = Array.from({ length: 20 }, (_, i) => ({
      title: `T${i}`,
      estimatedMinutes: i === 0 ? 2000 : 1,
      priority: 'medium',
    }));
    const { roadmap, warnings } = sanitizeRoadmap({
      summary: 's',
      strategy: 's',
      milestones: Array.from({ length: 9 }, (_, i) => ({ title: `M${i}`, tasks })),
    });
    expect(roadmap.milestones.length).toBeLessThanOrEqual(6);
    expect(roadmap.milestones.flatMap((m) => m.tasks).length).toBeLessThanOrEqual(40);
    expect(roadmap.milestones[0].tasks[0].estimatedMinutes).toBe(240);
    expect(roadmap.milestones[0].tasks[1].estimatedMinutes).toBe(10);
    expect(warnings.length).toBeGreaterThan(0);
  });
});
