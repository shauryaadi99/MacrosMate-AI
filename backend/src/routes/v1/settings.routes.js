import { Router } from 'express';
import * as trackingService from '../../services/tracking.service.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { updateSettingsSchema } from '../../validators/tracking.validator.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const settings = await trackingService.getUserSettings(req.userId);
    return sendSuccess(res, 200, 'Settings fetched', { settings });
  })
);

router.put(
  '/',
  validate(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const settings = await trackingService.updateUserSettings(req.userId, req.body);
    return sendSuccess(res, 200, 'Settings updated', { settings });
  })
);

export default router;
