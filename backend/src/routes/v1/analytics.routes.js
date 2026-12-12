import { Router } from 'express';
import * as analyticsService from '../../services/analytics.service.js';
import * as assistantService from '../../services/nutritionAssistant.service.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { analyticsQuerySchema } from '../../validators/tracking.validator.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate(analyticsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const analytics = await analyticsService.getNutritionAnalytics(req.userId, req.query);
    return sendSuccess(res, 200, 'Analytics fetched', analytics);
  })
);

router.post(
  '/weekly-report',
  asyncHandler(async (req, res) => {
    const report = await assistantService.generateWeeklyNutritionReport(req.userId);
    return sendSuccess(res, 200, 'Weekly nutrition report generated', report);
  })
);

export default router;
