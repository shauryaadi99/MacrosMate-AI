import { Router } from 'express';
import * as mealController from '../../controllers/meal.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  createMealSchema,
  listMealsQuerySchema,
  updateMealSchema,
} from '../../validators/meal.validator.js';

const router = Router();

router.use(requireAuth);

router.post('/', validate(createMealSchema), asyncHandler(mealController.create));
router.get('/', validate(listMealsQuerySchema, 'query'), asyncHandler(mealController.list));
router.get('/:id', asyncHandler(mealController.getById));
router.put('/:id', validate(updateMealSchema), asyncHandler(mealController.update));
router.delete('/:id', asyncHandler(mealController.remove));
router.post('/:id/duplicate', asyncHandler(mealController.duplicate));

export default router;
