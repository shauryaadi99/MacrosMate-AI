import { z } from 'zod';
import { SavedMeal } from '../models/SavedMeal.model.js';
import { Meal } from '../models/Meal.model.js';
import { User } from '../models/User.model.js';
import { computeMealTotals } from '../models/foodItem.schema.js';
import { ApiError } from '../utils/ApiError.js';
import { toLocalDateKey } from '../utils/timezone.js';
import { foodItemInputSchema } from '../validators/meal.validator.js';

export const createSavedMealSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required').max(120),
  mealType: z
    .enum(['breakfast', 'lunch', 'evening_snacks', 'dinner', 'custom'])
    .optional()
    .default('custom'),
  isFavorite: z.boolean().optional().default(true),
  foodItems: z.array(foodItemInputSchema).min(1),
});

export async function listSavedMeals(userId) {
  return SavedMeal.find({ userId }).sort({ isFavorite: -1, updatedAt: -1 });
}

export async function createSavedMeal(userId, payload) {
  const totals = computeMealTotals(payload.foodItems);
  return SavedMeal.create({
    userId,
    name: payload.name,
    mealType: payload.mealType,
    isFavorite: payload.isFavorite,
    foodItems: payload.foodItems,
    ...totals,
  });
}

export async function toggleFavoriteSavedMeal(userId, savedMealId) {
  const item = await SavedMeal.findOne({ _id: savedMealId, userId });
  if (!item) throw new ApiError(404, 'Saved meal not found');
  item.isFavorite = !item.isFavorite;
  await item.save();
  return item;
}

export async function deleteSavedMeal(userId, savedMealId) {
  const deleted = await SavedMeal.findOneAndDelete({ _id: savedMealId, userId });
  if (!deleted) throw new ApiError(404, 'Saved meal not found');
  return { deletedId: savedMealId };
}

export async function logSavedMealToDiary(userId, savedMealId, { mealType, date } = {}) {
  const [user, template] = await Promise.all([
    User.findById(userId),
    SavedMeal.findOne({ _id: savedMealId, userId }),
  ]);

  if (!user) throw new ApiError(404, 'User not found');
  if (!template) throw new ApiError(404, 'Saved meal not found');

  const targetDate = date ? new Date(date) : new Date();
  const localDateKey = toLocalDateKey(targetDate, user.timezone);
  const items = template.foodItems.map((i) => ({
    name: i.name,
    quantity: i.quantity,
    unit: i.unit,
    calories: i.calories,
    protein: i.protein,
    carbs: i.carbs,
    fat: i.fat,
    fibre: i.fibre,
    sugar: i.sugar,
    isEstimated: i.isEstimated,
  }));

  const totals = computeMealTotals(items);

  return Meal.create({
    userId: user._id,
    mealType: mealType || template.mealType,
    title: template.name,
    date: targetDate,
    localDateKey,
    foodItems: items,
    ...totals,
    aiProviderUsed: 'manual',
  });
}
