import { Meal } from '../models/Meal.model.js';
import { User } from '../models/User.model.js';
import { computeMealTotals } from '../models/foodItem.schema.js';
import { ApiError } from '../utils/ApiError.js';
import { toLocalDateKey } from '../utils/timezone.js';
import { isCloudinaryConfigured, uploadFoodImage } from './cloudinary.service.js';

/**
 * Creates a confirmed meal record in MongoDB.
 * Uploads optional base64 image to Cloudinary if configured, and computes totals
 * exclusively from the user-confirmed foodItems array.
 */
export async function createMeal(userId, payload) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const mealDate = payload.date ? new Date(payload.date) : new Date();
  const localDateKey = toLocalDateKey(mealDate, user.timezone);

  let imageUrl = payload.imageUrl || null;
  let imagePublicId = null;

  if (!imageUrl && payload.imageBase64 && isCloudinaryConfigured()) {
    try {
      const uploaded = await uploadFoodImage({
        imageBase64: payload.imageBase64,
        mimeType: payload.imageMimeType,
        userId,
      });
      imageUrl = uploaded.imageUrl;
      imagePublicId = uploaded.imagePublicId;
    } catch {
      // Do not block meal logging if optional image hosting is momentarily unavailable
    }
  }

  const totals = computeMealTotals(payload.foodItems);

  const meal = await Meal.create({
    userId: user._id,
    mealType: payload.mealType,
    title: payload.title || '',
    date: mealDate,
    localDateKey,
    imageUrl,
    imagePublicId,
    foodItems: payload.foodItems,
    ...totals,
    aiProviderUsed: payload.aiProviderUsed || 'manual',
    notes: payload.notes || '',
  });

  return meal;
}

/**
 * Lists meals for the authenticated user with timezone-safe date filtering and pagination.
 */
export async function listMeals(userId, query) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const filter = { userId: user._id };

  if (query.date) {
    filter.localDateKey = query.date;
  } else if (query.startDate || query.endDate) {
    filter.localDateKey = {};
    if (query.startDate) filter.localDateKey.$gte = query.startDate;
    if (query.endDate) filter.localDateKey.$lte = query.endDate;
  }

  if (query.mealType) {
    filter.mealType = query.mealType;
  }

  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { 'foodItems.name': regex }, { notes: regex }];
  }

  const page = query.page || 1;
  const limit = query.limit || 30;
  const skip = (page - 1) * limit;

  const [meals, totalCount] = await Promise.all([
    Meal.find(filter).sort({ localDateKey: -1, date: -1 }).skip(skip).limit(limit),
    Meal.countDocuments(filter),
  ]);

  return {
    meals,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
  };
}

/**
 * Fetches a single meal owned by the authenticated user.
 */
export async function getMealById(userId, mealId) {
  const meal = await Meal.findOne({ _id: mealId, userId });
  if (!meal) {
    throw new ApiError(404, 'Meal not found');
  }
  return meal;
}

/**
 * Updates an existing meal and recalculates meal totals from confirmed items.
 */
export async function updateMeal(userId, mealId, payload) {
  const [user, meal] = await Promise.all([
    User.findById(userId),
    Meal.findOne({ _id: mealId, userId }),
  ]);

  if (!user) throw new ApiError(404, 'User not found');
  if (!meal) throw new ApiError(404, 'Meal not found');

  if (payload.mealType !== undefined) meal.mealType = payload.mealType;
  if (payload.title !== undefined) meal.title = payload.title;
  if (payload.notes !== undefined) meal.notes = payload.notes;
  if (payload.date !== undefined) {
    const nextDate = new Date(payload.date);
    meal.date = nextDate;
    meal.localDateKey = toLocalDateKey(nextDate, user.timezone);
  }
  if (payload.foodItems !== undefined) {
    meal.foodItems = payload.foodItems;
  }

  await meal.save();
  return meal;
}

/**
 * Deletes a meal owned by the authenticated user.
 */
export async function deleteMeal(userId, mealId) {
  const deleted = await Meal.findOneAndDelete({ _id: mealId, userId });
  if (!deleted) {
    throw new ApiError(404, 'Meal not found');
  }
  return { deletedId: mealId };
}

/**
 * Duplicates a previous meal onto today's (or specified) date/mealType.
 */
export async function duplicateMeal(userId, mealId, { mealType, date } = {}) {
  const [user, sourceMeal] = await Promise.all([
    User.findById(userId),
    Meal.findOne({ _id: mealId, userId }),
  ]);

  if (!user) throw new ApiError(404, 'User not found');
  if (!sourceMeal) throw new ApiError(404, 'Source meal not found');

  const targetDate = date ? new Date(date) : new Date();
  const localDateKey = toLocalDateKey(targetDate, user.timezone);
  const clonedItems = sourceMeal.foodItems.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    fibre: item.fibre,
    sugar: item.sugar,
    isEstimated: item.isEstimated,
  }));

  const totals = computeMealTotals(clonedItems);

  const duplicate = await Meal.create({
    userId: user._id,
    mealType: mealType || sourceMeal.mealType,
    title: sourceMeal.title,
    date: targetDate,
    localDateKey,
    imageUrl: sourceMeal.imageUrl,
    foodItems: clonedItems,
    ...totals,
    aiProviderUsed: sourceMeal.aiProviderUsed,
    notes: sourceMeal.notes,
  });

  return duplicate;
}
