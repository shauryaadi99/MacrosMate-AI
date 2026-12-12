import mongoose from 'mongoose';
import { foodItemSchema, computeMealTotals } from './foodItem.schema.js';

const savedMealSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'evening_snacks', 'dinner', 'custom'],
      default: 'custom',
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    foodItems: {
      type: [foodItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'A saved meal must contain at least one food item',
      },
    },
    totalCalories: { type: Number, required: true, min: 0 },
    totalProtein: { type: Number, required: true, min: 0 },
    totalCarbs: { type: Number, required: true, min: 0 },
    totalFat: { type: Number, required: true, min: 0 },
    totalFibre: { type: Number, required: true, min: 0, default: 0 },
    totalSugar: { type: Number, required: true, min: 0, default: 0 },
  },
  {
    timestamps: true,
    collection: 'SavedMeals',
  }
);

savedMealSchema.index({ userId: 1, isFavorite: -1, updatedAt: -1 });

savedMealSchema.pre('validate', function syncTotals(next) {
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

export const SavedMeal =
  mongoose.models.SavedMeal || mongoose.model('SavedMeal', savedMealSchema);
