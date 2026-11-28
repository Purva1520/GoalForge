import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { daysInclusive } from '../utils/dates.js';
import { aiAdaptSchema, aiBreakdownSchema, aiRoadmapSchema } from '../validators/schemas.js';
import { mockAdaptSuggestions, mockBreakdown, mockRoadmap } from './mockAi.js';

/**
 * All model access lives here. The browser never sees the key; every response is parsed
 * as JSON, validated with Zod, and sanitised before anything else uses it.
 */

export const LIMITS = {
  minMilestones: 2,
  maxMilestones: 6,
  maxTasksPerMilestone: 8,
  maxTotalTasks: 40,
  minTaskMinutes: 10,
  maxTaskMinutes: 240,
};

let client = null;
let clientOverride = null; // tests can inject a fake client

export function __setAiClientForTests(fake) {
  clientOverride = fake;
}

export function aiStatus() {
  if (clientOverride) return { mode: 'gemini', model: env.GEMINI_MODEL, configured: true };
  const mode =
    env.AI_MODE === 'mock'
      ? 'mock'
      : env.AI_MODE === 'gemini'
        ? 'gemini'
        : env.GEMINI_API_KEY
          ? 'gemini'
          : 'mock';
  return {
    mode,
    model: mode === 'gemini' ? env.GEMINI_MODEL : null,
    configured: mode === 'mock' || Boolean(env.GEMINI_API_KEY),
  };
}

function getClient() {
  if (clientOverride) return clientOverride;
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, 'Live AI is not configured. Add GEMINI_API_KEY or set AI_MODE=mock.', {
      code: 'AI_NOT_CONFIGURED',
    });
  }
  client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  return client;
}

function mapProviderError(err) {
  if (err instanceof AppError) return err;
  const status = err?.status ?? err?.code;
  const msg = String(err?.message ?? '');
  if (err?.name === 'AbortError' || /timed? ?out|abort/i.test(msg)) {
    return new AppError(504, 'The AI took too long to respond. Please try again.', {
      code: 'AI_TIMEOUT',
    });
  }
  if (status === 429 || /quota|rate/i.test(msg)) {
    return new AppError(
      429,
      'The AI provider is rate limiting requests. Wait a minute and try again.',
      {
        code: 'AI_RATE_LIMITED',
      },
    );
  }
  if (status === 401 || status === 403 || /api key/i.test(msg)) {
    return new AppError(503, 'The AI provider rejected the API key. Check GEMINI_API_KEY.', {
      code: 'AI_AUTH_FAILED',
    });
  }
  return new AppError(502, 'The AI service failed to respond. Please try again.', {
    code: 'AI_FAILED',
  });
}

/** Call Gemini for structured JSON and validate it. Retries once on invalid output. */
async function generateJson({ prompt, jsonSchema, zodSchema, system }) {
  const ai = getClient();
  let lastIssue = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), env.AI_TIMEOUT_MS);
    let raw;
    try {
      const res = await ai.models.generateContent({
        model: env.GEMINI_MODEL,
        contents:
          attempt === 0
            ? prompt
            : `${prompt}\n\nYour previous answer was invalid (${lastIssue}). Return ONLY valid JSON matching the schema.`,
        config: {
          systemInstruction: system,
          responseMimeType: 'application/json',
          responseJsonSchema: jsonSchema,
          temperature: 0.4,
          abortSignal: controller.signal,
          httpOptions: { timeout: env.AI_TIMEOUT_MS },
        },
      });
      raw = typeof res.text === 'function' ? res.text() : res.text;
    } catch (err) {
      throw mapProviderError(err);
    } finally {
      clearTimeout(timer);
    }
    let data;
    try {
      data = JSON.parse(String(raw ?? '').replace(/^```(?:json)?\s*|\s*```$/g, ''));
    } catch {
      lastIssue = 'not parseable JSON';
      continue;
    }
    const parsed = zodSchema.safeParse(data);
    if (parsed.success) return parsed.data;
    lastIssue = parsed.error.issues[0]?.message ?? 'schema mismatch';
  }
  throw new AppError(502, 'The AI returned an invalid plan. Please try again.', {
    code: 'AI_INVALID_RESPONSE',
    details: lastIssue,
  });
}

const roundTo5 = (n) => Math.round(n / 5) * 5;
export const clampMinutes = (n) =>
  Math.min(LIMITS.maxTaskMinutes, Math.max(LIMITS.minTaskMinutes, roundTo5(Number(n) || 30)));

/**
 * Enforce realistic structure on any roadmap (AI or mock): bounded milestone/task counts,
 * clamped estimates, no empty milestones. Returns { roadmap, warnings }.
 */
export function sanitizeRoadmap(roadmap) {
  const warnings = [];
  let milestones = roadmap.milestones.filter((m) => m.tasks?.length);
  if (milestones.length > LIMITS.maxMilestones) {
    warnings.push(`Merged the plan down to ${LIMITS.maxMilestones} milestones.`);
    const extra = milestones.slice(LIMITS.maxMilestones - 1);
    milestones = milestones.slice(0, LIMITS.maxMilestones - 1);
    milestones.push({
      title: extra[0].title,
      description: extra[0].description,
      tasks: extra.flatMap((m) => m.tasks),
    });
  }
  let total = 0;
  let trimmed = 0;
  let clamped = 0;
  milestones = milestones
    .map((m) => {
      let tasks = m.tasks;
      if (tasks.length > LIMITS.maxTasksPerMilestone) {
        trimmed += tasks.length - LIMITS.maxTasksPerMilestone;
        tasks = tasks.slice(0, LIMITS.maxTasksPerMilestone);
      }
      const room = Math.max(0, LIMITS.maxTotalTasks - total);
      if (tasks.length > room) {
        trimmed += tasks.length - room;
        tasks = tasks.slice(0, room);
      }
      total += tasks.length;
      return {
        title: m.title,
        description: m.description ?? '',
        tasks: tasks.map((t) => {
          const est = clampMinutes(t.estimatedMinutes);
          if (est !== Math.round(Number(t.estimatedMinutes))) clamped += 1;
          return {
            title: t.title,
            description: t.description ?? '',
            completionCriteria: t.completionCriteria ?? '',
            estimatedMinutes: est,
            priority: t.priority ?? 'medium',
          };
        }),
      };
    })
    .filter((m) => m.tasks.length);
  if (trimmed)
    warnings.push(
      `Trimmed ${trimmed} excess task${trimmed === 1 ? '' : 's'} to keep the plan focused.`,
    );
  if (clamped) {
    warnings.push(
      `Adjusted ${clamped} unrealistic estimate${clamped === 1 ? '' : 's'} to ${LIMITS.minTaskMinutes}–${LIMITS.maxTaskMinutes} minutes.`,
    );
  }
  if (!milestones.length) {
    throw new AppError(502, 'The AI returned an empty plan. Please try again.', {
      code: 'AI_INVALID_RESPONSE',
    });
  }
  return {
    roadmap: { summary: roadmap.summary, strategy: roadmap.strategy, milestones },
    warnings,
  };
}

// ---------- JSON schemas sent to Gemini (kept small and explicit) ----------
const ROADMAP_JSON_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    strategy: { type: 'string' },
    milestones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                description: { type: 'string' },
                completionCriteria: { type: 'string' },
                estimatedMinutes: { type: 'integer' },
                priority: { type: 'string', enum: ['high', 'medium', 'low'] },
              },
              required: [
                'title',
                'description',
                'completionCriteria',
                'estimatedMinutes',
                'priority',
              ],
            },
          },
        },
        required: ['title', 'description', 'tasks'],
      },
    },
  },
  required: ['summary', 'strategy', 'milestones'],
};

const BREAKDOWN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, estimatedMinutes: { type: 'integer' } },
        required: ['title', 'estimatedMinutes'],
      },
    },
  },
  required: ['steps'],
};

const ADAPT_JSON_SCHEMA = {
  type: 'object',
  properties: {
    note: { type: 'string' },
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['simplify', 'split', 'deprioritize'] },
          taskId: { type: 'string' },
          rationale: { type: 'string' },
          newTitle: { type: 'string' },
          newEstimatedMinutes: { type: 'integer' },
          parts: {
            type: 'array',
            items: {
              type: 'object',
              properties: { title: { type: 'string' }, estimatedMinutes: { type: 'integer' } },
              required: ['title', 'estimatedMinutes'],
            },
          },
        },
        required: ['type', 'taskId', 'rationale'],
      },
    },
  },
  required: ['note', 'suggestions'],
};

const SYSTEM = `You are GoalForge's planning engine. You turn goals into realistic, specific, actionable plans.
Rules: tasks must be concrete actions (not vague themes), each with a clear, checkable completion criterion.
Never invent dates — the app schedules tasks itself. Respond with JSON only.`;

// ---------- Public API ----------

export async function generateRoadmap(input, { startDate }) {
  const status = aiStatus();
  let raw;
  if (status.mode === 'mock') {
    raw = aiRoadmapSchema.parse(mockRoadmap(input, { startDate }));
  } else {
    const days = daysInclusive(startDate, input.targetDate);
    const budget = days * input.dailyAvailableMinutes;
    const prompt = `Create a roadmap for this goal.
Goal: ${input.title}
Details: ${input.description || '(none)'}
Category: ${input.category}
Experience level: ${input.experienceLevel}
Time available: ${days} days × ${input.dailyAvailableMinutes} minutes/day = ${budget} minutes total.
Constraints: ${input.constraints || '(none)'}
${input.regenerateHint ? `User feedback on the previous version: ${input.regenerateHint}` : ''}

Requirements:
- ${LIMITS.minMilestones}–${LIMITS.maxMilestones} milestones in logical order (earlier milestones are prerequisites).
- 3–${LIMITS.maxTasksPerMilestone} tasks per milestone, at most ${LIMITS.maxTotalTasks} tasks total.
- estimatedMinutes between ${LIMITS.minTaskMinutes} and ${Math.min(LIMITS.maxTaskMinutes, Math.max(30, input.dailyAvailableMinutes))}; prefer tasks that fit in one day.
- Total estimated minutes should be about 75–90% of ${budget} so the plan has slack.
- priority: "high" for prerequisite or core work, "low" for nice-to-haves.`;
    raw = await generateJson({
      prompt,
      jsonSchema: ROADMAP_JSON_SCHEMA,
      zodSchema: aiRoadmapSchema,
      system: SYSTEM,
    });
  }
  const { roadmap, warnings } = sanitizeRoadmap(raw);
  return { source: status.mode, model: status.model, roadmap, warnings };
}

export async function breakdownTask({ task, goal }) {
  const status = aiStatus();
  let data;
  if (status.mode === 'mock') {
    data = mockBreakdown(task);
  } else {
    const prompt = `Break this task into 2–5 smaller, concrete steps someone can start immediately.
Goal: ${goal.title} (${goal.experienceLevel})
Task: ${task.title}
Description: ${task.description || '(none)'}
Done when: ${task.completionCriteria || '(not specified)'}
Total estimate: ${task.estimatedMinutes} minutes — step estimates should add up to roughly this.`;
    data = await generateJson({
      prompt,
      jsonSchema: BREAKDOWN_JSON_SCHEMA,
      zodSchema: aiBreakdownSchema,
      system: SYSTEM,
    });
  }
  const parsed = aiBreakdownSchema.parse(data);
  const steps = parsed.steps.slice(0, 5).map((s) => ({
    title: s.title,
    estimatedMinutes: Math.min(240, Math.max(5, roundTo5(s.estimatedMinutes) || 5)),
  }));
  return { source: status.mode, model: status.model, steps };
}

/**
 * Ask for suggestions to simplify / split / deprioritise unfinished work. The response is
 * filtered to unfinished task IDs we actually sent, so it can never reference completed work.
 */
export async function suggestAdaptations({
  goal,
  unfinishedTasks,
  feasibility,
  dailyMinutes,
  reason,
}) {
  const status = aiStatus();
  let data;
  if (status.mode === 'mock') {
    data = mockAdaptSuggestions({ unfinishedTasks, dailyMinutes, fits: feasibility.fits });
  } else {
    const list = unfinishedTasks
      .slice(0, 40)
      .map(
        (t) =>
          `- id=${t._id} | ${t.title} | ${t.estimatedMinutes} min | priority ${t.priority} | ${t.status}`,
      )
      .join('\n');
    const prompt = `A user has fallen behind on their goal and needs the remaining plan to be realistic.
Goal: ${goal.title}
User's explanation: ${reason || '(none given)'}
Daily time: ${dailyMinutes} minutes. Remaining work: ${feasibility.requiredMinutes} minutes. Time available before deadline: ${feasibility.availableMinutes} minutes.
Plan ${feasibility.fits ? 'fits' : 'does NOT fit'} the deadline.

Unfinished tasks:
${list}

Suggest up to 6 changes using ONLY these task ids:
- "split" a task longer than the daily time into 2–4 parts (parts' minutes should sum to about the original).
- "simplify" a task by reducing scope (give newEstimatedMinutes, optional clearer newTitle).
- "deprioritize" a nice-to-have task so critical work happens first.
Never suggest deleting work or marking anything complete. Give a one-sentence rationale per suggestion.`;
    data = await generateJson({
      prompt,
      jsonSchema: ADAPT_JSON_SCHEMA,
      zodSchema: aiAdaptSchema,
      system: SYSTEM,
    });
  }
  const parsed = aiAdaptSchema.parse(data);
  const valid = new Map(unfinishedTasks.map((t) => [String(t._id), t]));
  const seen = new Set();
  const suggestions = [];
  for (const s of parsed.suggestions) {
    const t = valid.get(s.taskId);
    if (!t || seen.has(s.taskId)) continue;
    if (s.type === 'simplify') {
      if (!s.newEstimatedMinutes || s.newEstimatedMinutes >= t.estimatedMinutes) continue;
      suggestions.push({
        type: 'simplify',
        taskId: s.taskId,
        rationale: s.rationale,
        newTitle: s.newTitle || undefined,
        newEstimatedMinutes: Math.max(5, roundTo5(s.newEstimatedMinutes)),
      });
    } else if (s.type === 'split') {
      const parts = (s.parts ?? []).slice(0, 4).map((p) => ({
        title: p.title,
        estimatedMinutes: Math.min(600, Math.max(5, roundTo5(p.estimatedMinutes))),
      }));
      if (parts.length < 2) continue;
      suggestions.push({ type: 'split', taskId: s.taskId, rationale: s.rationale, parts });
    } else {
      suggestions.push({ type: 'deprioritize', taskId: s.taskId, rationale: s.rationale });
    }
    seen.add(s.taskId);
  }
  return {
    source: status.mode,
    model: status.model,
    note: parsed.note,
    suggestions: suggestions.slice(0, 8),
  };
}
