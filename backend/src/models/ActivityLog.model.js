import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    activityType: {
      type: String,
      enum: ['walking', 'running', 'cycling', 'gym', 'yoga', 'swimming', 'sports', 'other'],
      required: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    durationMin: {
      type: Number,
      required: true,
      min: 1,
      max: 1440,
    },
    distanceKm: {
      type: Number,
      min: 0,
      max: 500,
      default: null,
    },
    caloriesBurned: {
      type: Number,
      min: 0,
      max: 10000,
      default: 0,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    localDateKey: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'ActivityLogs',
  }
);

activityLogSchema.index({ userId: 1, localDateKey: -1, date: -1 });

export const ActivityLog =
  mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema);
