import mongoose from 'mongoose';

/**
 * Embedded subdocument schema representing a single food item within a meal or template.
 */
export const foodItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
      default: 'serving',
      maxlength: 40,
    },
    calories: {
      type: Number,
      required: true,
      min: 0,
    },
    protein: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    carbs: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    fat: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    fibre: {
      type: Number,
      min: 0,
      default: 0,
    },
    sugar: {
      type: Number,
      min: 0,
      default: 0,
    },
    isEstimated: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

/**
 * Computes meal-level nutrition totals from an array of food items.
 * Keeps totals consistent with embedded subdocuments.
 * @param {Array} foodItems
 */
export function computeMealTotals(foodItems = []) {
  const totals = foodItems.reduce(
    (acc, item) => {
      acc.totalCalories += Number(item.calories) || 0;
      acc.totalProtein += Number(item.protein) || 0;
      acc.totalCarbs += Number(item.carbs) || 0;
      acc.totalFat += Number(item.fat) || 0;
      acc.totalFibre += Number(item.fibre) || 0;
      acc.totalSugar += Number(item.sugar) || 0;
      return acc;
    },
    {
      totalCalories: 0,
      totalProtein: 0,
      totalCarbs: 0,
      totalFat: 0,
      totalFibre: 0,
      totalSugar: 0,
    }
  );

  return {
    totalCalories: Math.round(totals.totalCalories * 10) / 10,
    totalProtein: Math.round(totals.totalProtein * 10) / 10,
    totalCarbs: Math.round(totals.totalCarbs * 10) / 10,
    totalFat: Math.round(totals.totalFat * 10) / 10,
    totalFibre: Math.round(totals.totalFibre * 10) / 10,
    totalSugar: Math.round(totals.totalSugar * 10) / 10,
  };
}
