import mongoose from 'mongoose';

export const TASK_STATUSES = ['pending', 'in_progress', 'completed'];
export const PRIORITIES = ['low', 'medium', 'high'];

const checklistItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    estimatedMinutes: { type: Number, min: 1, max: 480, default: 15 },
    done: { type: Boolean, default: false },
  },
  { _id: true },
);

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Goal', required: true },
    milestoneId: { type: mongoose.Schema.Types.ObjectId, required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    completionCriteria: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: TASK_STATUSES, default: 'pending' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    order: { type: Number, default: 0 },
    estimatedMinutes: { type: Number, required: true, min: 5, max: 600 },
    scheduledDate: { type: String, required: true }, // YYYY-MM-DD in the user's calendar
    checklist: { type: [checklistItemSchema], default: [] },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

taskSchema.index({ goalId: 1, milestoneId: 1, order: 1 });
taskSchema.index({ userId: 1, scheduledDate: 1, status: 1 });
taskSchema.index({ userId: 1, completedAt: 1 });

export const Task = mongoose.model('Task', taskSchema);
