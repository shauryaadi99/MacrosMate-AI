import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    age: {
      type: Number,
      min: 13,
      max: 120,
    },
    heightCm: {
      type: Number,
      min: 50,
      max: 275,
    },
    currentWeightKg: {
      type: Number,
      min: 20,
      max: 400,
    },
    targetWeightKg: {
      type: Number,
      min: 20,
      max: 400,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'prefer_not_to_say'],
      default: 'prefer_not_to_say',
    },
    activityLevel: {
      type: String,
      enum: ['sedentary', 'light', 'moderate', 'active', 'very_active'],
      default: 'moderate',
    },
    fitnessGoal: {
      type: String,
      enum: ['weight_loss', 'maintenance', 'muscle_gain'],
      default: 'maintenance',
    },
    dietaryPreference: {
      type: String,
      enum: ['vegetarian', 'non_vegetarian', 'vegan', 'eggetarian', 'pescatarian', 'other'],
      default: 'non_vegetarian',
    },
    timezone: {
      type: String,
      default: 'UTC',
      trim: true,
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    settings: {
      theme: {
        type: String,
        enum: ['dark', 'light', 'system'],
        default: 'dark',
      },
      aiMode: {
        type: String,
        enum: ['auto', 'gemini_only', 'groq_only'],
        default: 'auto',
      },
      subtractExerciseCalories: {
        type: Boolean,
        default: false,
      },
      mealReminders: {
        enabled: { type: Boolean, default: false },
        breakfastTime: { type: String, default: '08:30' },
        lunchTime: { type: String, default: '13:00' },
        dinnerTime: { type: String, default: '20:00' },
      },
    },
  },
  {
    timestamps: true,
    collection: 'Users',
  }
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    age: this.age ?? null,
    heightCm: this.heightCm ?? null,
    currentWeightKg: this.currentWeightKg ?? null,
    targetWeightKg: this.targetWeightKg ?? null,
    gender: this.gender,
    activityLevel: this.activityLevel,
    fitnessGoal: this.fitnessGoal,
    dietaryPreference: this.dietaryPreference,
    timezone: this.timezone,
    onboardingCompleted: this.onboardingCompleted,
    settings: this.settings,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.models.User || mongoose.model('User', userSchema);
