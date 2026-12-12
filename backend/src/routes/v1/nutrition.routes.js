import { Router } from 'express';
import { z } from 'zod';
import * as nutritionController from '../../controllers/nutrition.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();

const dailyQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format')
    .optional(),
});

router.use(requireAuth);

router.get('/dashboard', asyncHandler(nutritionController.getDashboard));
router.get(
  '/daily',
  validate(dailyQuerySchema, 'query'),
  asyncHandler(nutritionController.getDailySummary)
);

export default router;
