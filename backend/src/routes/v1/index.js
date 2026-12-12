import { Router } from 'express';
import { getDBStatus } from '../../config/db.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import nutritionRoutes from './nutrition.routes.js';
import aiRoutes from './ai.routes.js';
import mealRoutes from './meal.routes.js';
import savedMealRoutes from './savedMeal.routes.js';
import weightRoutes from './weight.routes.js';
import waterRoutes from './water.routes.js';
import activityRoutes from './activity.routes.js';
import settingsRoutes from './settings.routes.js';
import analyticsRoutes from './analytics.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  return sendSuccess(res, 200, 'MacroMate AI API is healthy', {
    service: 'macromate-api',
    version: 'v1',
    database: getDBStatus(),
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/nutrition', nutritionRoutes);
router.use('/ai', aiRoutes);
router.use('/meals', mealRoutes);
router.use('/saved-meals', savedMealRoutes);
router.use('/weight', weightRoutes);
router.use('/water', waterRoutes);
router.use('/activities', activityRoutes);
router.use('/settings', settingsRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
