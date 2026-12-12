import mongoose from 'mongoose';

const dailyGoalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    caloriesTarget: {
      type: Number,
      required: true,
      min: 800,
      max: 10000,
    },
    proteinTargetG: {
      type: Number,
      required: true,
      min: 10,
      max: 600,
    },
    carbsTargetG: {
      type: Number,
      required: true,
      min: 10,
      max: 1200,
    },
    fatTargetG: {
      type: Number,
      required: true,
      min: 10,
      max: 400,
    },
    fibreTargetG: {
      type: Number,
      default: 30,
      min: 5,
      max: 150,
    },
    sugarLimitG: {
      type: Number,
      default: 50,
      min: 5,
      max: 300,
    },
    waterTargetMl: {
      type: Number,
      default: 2500,
      min: 500,
      max: 10000,
    },
    isCustom: {
      type: Boolean,
      default: false,
    },
    bmr: {
      type: Number,
      default: null,
    },
    tdee: {
      type: Number,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'DailyGoals',
  }
);

export const DailyGoal =
  mongoose.models.DailyGoal || mongoose.model('DailyGoal', dailyGoalSchema);
