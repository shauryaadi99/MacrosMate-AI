import { Router } from 'express';
import * as trackingService from '../../services/tracking.service.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { createWaterSchema } from '../../validators/tracking.validator.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await trackingService.getWaterSummary(req.userId, req.query.date);
    return sendSuccess(res, 200, 'Water summary fetched', data);
  })
);

router.post(
  '/',
  validate(createWaterSchema),
  asyncHandler(async (req, res) => {
    const entry = await trackingService.addWaterLog(req.userId, req.body);
    return sendSuccess(res, 201, 'Water intake logged', { entry });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await trackingService.deleteWaterLog(req.userId, req.params.id);
    return sendSuccess(res, 200, 'Water entry deleted', result);
  })
);

export default router;
