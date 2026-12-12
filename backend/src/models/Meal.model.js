import mongoose from 'mongoose';
import { foodItemSchema, computeMealTotals } from './foodItem.schema.js';

const mealSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'evening_snacks', 'dinner', 'custom'],
      required: true,
      default: 'custom',
    },
    title: {
      type: String,
      trim: true,
      maxlength: 140,
      default: '',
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
    imageUrl: {
      type: String,
      default: null,
    },
    imagePublicId: {
      type: String,
      default: null,
    },
    foodItems: {
      type: [foodItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'A meal must contain at least one food item',
      },
    },
    totalCalories: { type: Number, required: true, min: 0 },
    totalProtein: { type: Number, required: true, min: 0 },
    totalCarbs: { type: Number, required: true, min: 0 },
    totalFat: { type: Number, required: true, min: 0 },
    totalFibre: { type: Number, required: true, min: 0, default: 0 },
    totalSugar: { type: Number, required: true, min: 0, default: 0 },
    aiProviderUsed: {
      type: String,
      enum: ['gemini', 'groq', 'manual'],
      default: 'manual',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'Meals',
  }
);

mealSchema.index({ userId: 1, localDateKey: -1, date: -1 });
mealSchema.index({ userId: 1, mealType: 1, localDateKey: -1 });

mealSchema.pre('validate', function syncTotals(next) {
  if (Array.isArray(this.foodItems) && this.foodItems.length > 0) {
    const totals = computeMealTotals(this.foodItems);
    this.totalCalories = totals.totalCalories;
    this.totalProtein = totals.totalProtein;
    this.totalCarbs = totals.totalCarbs;
    this.totalFat = totals.totalFat;
    this.totalFibre = totals.totalFibre;
    this.totalSugar = totals.totalSugar;
  }
  next();
});

export const Meal = mongoose.models.Meal || mongoose.model('Meal', mealSchema);
