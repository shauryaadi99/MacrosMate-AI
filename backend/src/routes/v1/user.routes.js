import { Router } from 'express';
import * as userController from '../../controllers/user.controller.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  onboardingSchema,
  updateGoalsSchema,
  updateProfileSchema,
} from '../../validators/user.validator.js';

const router = Router();

router.use(requireAuth);

router.put('/onboarding', validate(onboardingSchema), asyncHandler(userController.onboarding));
router.put('/profile', validate(updateProfileSchema), asyncHandler(userController.updateProfile));
router.get('/goals', asyncHandler(userController.getGoals));
router.put('/goals', validate(updateGoalsSchema), asyncHandler(userController.updateGoals));

export default router;
