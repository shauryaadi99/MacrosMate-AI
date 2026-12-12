import mongoose from 'mongoose';

const weightLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    weightKg: {
      type: Number,
      required: true,
      min: 20,
      max: 400,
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
    note: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'WeightLogs',
  }
);

weightLogSchema.index({ userId: 1, localDateKey: -1, date: -1 });

export const WeightLog =
  mongoose.models.WeightLog || mongoose.model('WeightLog', weightLogSchema);
