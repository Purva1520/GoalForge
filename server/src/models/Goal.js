import mongoose from 'mongoose';

export const GOAL_CATEGORIES = [
  'learning',
  'career',
  'project',
  'exam',
  'reading',
  'health',
  'productivity',
  'other',
];
export const EXPERIENCE_LEVELS = ['beginner', 'intermediate', 'advanced'];
export const GOAL_STATUSES = ['active', 'completed', 'archived'];

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    order: { type: Number, required: true },
    targetDate: { type: String }, // YYYY-MM-DD, set by the scheduler
  },
  { _id: true },
);

const adaptationSchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    reason: { type: String, trim: true, maxlength: 1000, default: '' },
    summary: { type: String, trim: true, maxlength: 2000 },
    rescheduledCount: { type: Number, default: 0 },
    previousTargetDate: String,
    newTargetDate: String,
    previousDailyMinutes: Number,
    newDailyMinutes: Number,
    appliedSuggestions: { type: Number, default: 0 },
  },
  { _id: true },
);

const goalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    category: { type: String, enum: GOAL_CATEGORIES, default: 'other' },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, default: 'beginner' },
    startDate: { type: String, required: true },
    targetDate: { type: String, required: true },
    dailyAvailableMinutes: { type: Number, required: true, min: 10, max: 720 },
    constraints: { type: String, trim: true, maxlength: 1000, default: '' },
    summary: { type: String, trim: true, maxlength: 2000, default: '' },
    strategy: { type: String, trim: true, maxlength: 3000, default: '' },
    status: { type: String, enum: GOAL_STATUSES, default: 'active' },
    completedAt: { type: Date, default: null },
    aiSource: { type: String, enum: ['gemini', 'mock', 'manual'], default: 'manual' },
    milestones: { type: [milestoneSchema], default: [] },
    adaptationHistory: { type: [adaptationSchema], default: [] },
  },
  { timestamps: true },
);

goalSchema.index({ userId: 1, status: 1, createdAt: -1 });

export const Goal = mongoose.model('Goal', goalSchema);
