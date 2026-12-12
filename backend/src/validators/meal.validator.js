import { z } from 'zod';

const mealTypeEnum = z.enum(['breakfast', 'lunch', 'evening_snacks', 'dinner', 'custom']);

export const foodItemInputSchema = z.object({
  name: z.string().trim().min(1, 'Food item name is required').max(160),
  quantity: z.coerce.number().min(0.05, 'Quantity must be positive').max(10000),
  unit: z.string().trim().min(1).max(40).default('serving'),
  calories: z.coerce.number().min(0).max(20000),
  protein: z.coerce.number().min(0).max(2000).default(0),
  carbs: z.coerce.number().min(0).max(3000).default(0),
  fat: z.coerce.number().min(0).max(2000).default(0),
  fibre: z.coerce.number().min(0).max(1000).optional().default(0),
  sugar: z.coerce.number().min(0).max(1000).optional().default(0),
  isEstimated: z.boolean().optional().default(false),
});

export const createMealSchema = z.object({
  mealType: mealTypeEnum.default('custom'),
  title: z.string().trim().max(140).optional().default(''),
  date: z.string().datetime().optional(),
  foodItems: z.array(foodItemInputSchema).min(1, 'At least one food item is required'),
  aiProviderUsed: z.enum(['gemini', 'groq', 'manual']).optional().default('manual'),
  imageBase64: z.string().max(8 * 1024 * 1024).optional(),
  imageMimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional().default('image/jpeg'),
  imageUrl: z.string().url().optional().nullable(),
  notes: z.string().trim().max(500).optional().default(''),
});

export const updateMealSchema = z.object({
  mealType: mealTypeEnum.optional(),
  title: z.string().trim().max(140).optional(),
  date: z.string().datetime().optional(),
  foodItems: z.array(foodItemInputSchema).min(1).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const listMealsQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date filter must use YYYY-MM-DD')
    .optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mealType: mealTypeEnum.optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});
