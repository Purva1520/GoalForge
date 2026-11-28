import { z } from 'zod';
import { EXPERIENCE_LEVELS, GOAL_CATEGORIES, GOAL_STATUSES } from '../models/Goal.js';
import { PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { isDateString, isValidTimeZone } from '../utils/dates.js';

const dateStr = z.string().refine(isDateString, 'Must be a date in YYYY-MM-DD format');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const text = (max) => z.string().trim().max(max);

// ---------- Auth & profile ----------
export const registerSchema = z.object({
  name: text(80).min(1, 'Name is required'),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password is too long'),
  timezone: z.string().refine(isValidTimeZone, 'Unknown timezone').optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Password is required').max(128),
});

export const updateMeSchema = z
  .object({
    name: text(80).min(1).optional(),
    timezone: z.string().refine(isValidTimeZone, 'Unknown timezone').optional(),
    preferences: z
      .object({
        theme: z.enum(['dark', 'light']).optional(),
        defaultDailyMinutes: z.number().int().min(10).max(720).optional(),
      })
      .optional(),
    currentPassword: z.string().max(128).optional(),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .optional(),
  })
  .refine((v) => !v.newPassword || v.currentPassword, {
    message: 'Current password is required to set a new password',
    path: ['currentPassword'],
  });

// ---------- Goal input ----------
export const goalInputSchema = z.object({
  title: text(140).min(3, 'Give your goal a short title'),
  description: text(2000).default(''),
  category: z.enum(GOAL_CATEGORIES).default('other'),
  targetDate: dateStr,
  dailyAvailableMinutes: z
    .number()
    .int()
    .min(10, 'At least 10 minutes')
    .max(720, 'At most 12 hours'),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).default('beginner'),
  constraints: text(1000).default(''),
});

export const generateRoadmapSchema = goalInputSchema.extend({
  regenerateHint: text(500).optional(),
});

const roadmapTaskInput = z.object({
  title: text(200).min(1, 'Task title is required'),
  description: text(2000).default(''),
  completionCriteria: text(500).default(''),
  estimatedMinutes: z.number().int().min(5).max(600),
  priority: z.enum(PRIORITIES).default('medium'),
});

const roadmapMilestoneInput = z.object({
  title: text(140).min(1, 'Milestone title is required'),
  description: text(1000).default(''),
  tasks: z.array(roadmapTaskInput).min(1, 'Each milestone needs at least one task').max(15),
});

export const createGoalSchema = goalInputSchema.extend({
  summary: text(2000).default(''),
  strategy: text(3000).default(''),
  aiSource: z.enum(['gemini', 'mock', 'manual']).default('manual'),
  milestones: z.array(roadmapMilestoneInput).min(1, 'Add at least one milestone').max(10),
});

export const updateGoalSchema = z
  .object({
    title: text(140).min(3).optional(),
    description: text(2000).optional(),
    category: z.enum(GOAL_CATEGORIES).optional(),
    constraints: text(1000).optional(),
    status: z.enum(GOAL_STATUSES).optional(),
    milestones: z
      .array(
        z.object({
          id: objectId,
          title: text(140).min(1).optional(),
          description: text(1000).optional(),
        }),
      )
      .optional(),
  })
  .strict();

// ---------- Tasks ----------
const checklistItem = z.object({
  _id: objectId.optional(),
  title: text(200).min(1),
  estimatedMinutes: z.number().int().min(1).max(480).default(15),
  done: z.boolean().default(false),
});

export const createTaskSchema = z.object({
  milestoneId: objectId,
  title: text(200).min(1, 'Task title is required'),
  description: text(2000).default(''),
  completionCriteria: text(500).default(''),
  estimatedMinutes: z.number().int().min(5).max(600).default(30),
  priority: z.enum(PRIORITIES).default('medium'),
  scheduledDate: dateStr.optional(),
});

export const updateTaskSchema = z
  .object({
    title: text(200).min(1).optional(),
    description: text(2000).optional(),
    completionCriteria: text(500).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    estimatedMinutes: z.number().int().min(5).max(600).optional(),
    scheduledDate: dateStr.optional(),
    milestoneId: objectId.optional(),
    checklist: z.array(checklistItem).max(20).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const listTasksQuery = z.object({
  goalId: objectId.optional(),
  status: z.enum(TASK_STATUSES).optional(),
  from: dateStr.optional(),
  to: dateStr.optional(),
});

// ---------- Adaptation ----------
export const suggestionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('simplify'),
    taskId: objectId,
    rationale: text(500).default(''),
    newTitle: text(200).optional(),
    newEstimatedMinutes: z.number().int().min(5).max(600),
  }),
  z.object({
    type: z.literal('split'),
    taskId: objectId,
    rationale: text(500).default(''),
    parts: z
      .array(
        z.object({ title: text(200).min(1), estimatedMinutes: z.number().int().min(5).max(600) }),
      )
      .min(2)
      .max(4),
  }),
  z.object({
    type: z.literal('deprioritize'),
    taskId: objectId,
    rationale: text(500).default(''),
  }),
]);

export const adaptationPreviewSchema = z.object({
  reason: text(1000).default(''),
  dailyMinutes: z.number().int().min(10).max(720).optional(),
  targetDate: dateStr.optional(),
  suggestions: z.array(suggestionSchema).max(20).default([]),
  includeAiSuggestions: z.boolean().default(false),
});

export const adaptationApplySchema = z.object({
  fingerprint: z.string().min(8).max(64),
  reason: text(1000).default(''),
  dailyMinutes: z.number().int().min(10).max(720).optional(),
  targetDate: dateStr.optional(),
  suggestions: z.array(suggestionSchema).max(20).default([]),
});

// ---------- AI responses (validated before use) ----------
export const aiRoadmapSchema = z.object({
  summary: z.string().trim().min(1).max(2000),
  strategy: z.string().trim().min(1).max(3000),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(140),
        description: z.string().trim().max(1000).default(''),
        tasks: z
          .array(
            z.object({
              title: z.string().trim().min(1).max(200),
              description: z.string().trim().max(2000).default(''),
              completionCriteria: z.string().trim().max(500).default(''),
              estimatedMinutes: z.coerce.number().finite().positive(),
              priority: z
                .string()
                .transform((p) => p.toLowerCase())
                .pipe(z.enum(PRIORITIES))
                .catch('medium'),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});

export const aiBreakdownSchema = z.object({
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        estimatedMinutes: z.coerce.number().finite().positive(),
      }),
    )
    .min(2),
});

export const aiAdaptSchema = z.object({
  note: z.string().trim().max(1000).default(''),
  suggestions: z
    .array(
      z.object({
        type: z.enum(['simplify', 'split', 'deprioritize']),
        taskId: z.string(),
        rationale: z.string().trim().max(500).default(''),
        newTitle: z.string().trim().max(200).optional(),
        newEstimatedMinutes: z.coerce.number().finite().positive().optional(),
        parts: z
          .array(
            z.object({
              title: z.string().trim().min(1).max(200),
              estimatedMinutes: z.coerce.number().positive(),
            }),
          )
          .optional(),
      }),
    )
    .default([]),
});
