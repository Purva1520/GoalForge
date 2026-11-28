import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
    timezone: { type: String, default: 'UTC' },
    preferences: {
      theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
      defaultDailyMinutes: { type: Number, min: 10, max: 720, default: 60 },
    },
  },
  { timestamps: true },
);

userSchema.index({ email: 1 }, { unique: true });

userSchema.methods.toPublic = function toPublic() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    timezone: this.timezone,
    preferences: {
      theme: this.preferences?.theme ?? 'dark',
      defaultDailyMinutes: this.preferences?.defaultDailyMinutes ?? 60,
    },
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
