import mongoose from 'mongoose';

const waterLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amountMl: {
      type: Number,
      required: true,
      min: 10,
      max: 5000,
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
  },
  {
    timestamps: true,
    collection: 'WaterLogs',
  }
);

waterLogSchema.index({ userId: 1, localDateKey: -1, date: -1 });

export const WaterLog =
  mongoose.models.WaterLog || mongoose.model('WaterLog', waterLogSchema);
