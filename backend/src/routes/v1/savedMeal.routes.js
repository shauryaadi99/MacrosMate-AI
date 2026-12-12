import { Router } from 'express';
import * as savedMealService from '../../services/savedMeal.service.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const savedMeals = await savedMealService.listSavedMeals(req.userId);
    return sendSuccess(res, 200, 'Saved meals fetched', { savedMeals });
  })
);

router.post(
  '/',
  validate(savedMealService.createSavedMealSchema),
  asyncHandler(async (req, res) => {
    const savedMeal = await savedMealService.createSavedMeal(req.userId, req.body);
    return sendSuccess(res, 201, 'Meal saved as template', { savedMeal });
  })
);

router.patch(
  '/:id/favorite',
  asyncHandler(async (req, res) => {
    const savedMeal = await savedMealService.toggleFavoriteSavedMeal(req.userId, req.params.id);
    return sendSuccess(res, 200, 'Favorite status updated', { savedMeal });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await savedMealService.deleteSavedMeal(req.userId, req.params.id);
    return sendSuccess(res, 200, 'Saved meal deleted', result);
  })
);

router.post(
  '/:id/log',
  asyncHandler(async (req, res) => {
    const meal = await savedMealService.logSavedMealToDiary(req.userId, req.params.id, req.body || {});
    return sendSuccess(res, 201, 'Saved meal logged to diary', { meal });
  })
);

export default router;
