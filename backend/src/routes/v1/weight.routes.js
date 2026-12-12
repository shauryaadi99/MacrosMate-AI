import { Router } from 'express';
import * as trackingService from '../../services/tracking.service.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { createWeightSchema, updateWeightSchema } from '../../validators/tracking.validator.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await trackingService.listWeightLogs(req.userId);
    return sendSuccess(res, 200, 'Weight history fetched', data);
  })
);

router.post(
  '/',
  validate(createWeightSchema),
  asyncHandler(async (req, res) => {
    const entry = await trackingService.addWeightLog(req.userId, req.body);
    return sendSuccess(res, 201, 'Weight entry logged', { entry });
  })
);

router.put(
  '/:id',
  validate(updateWeightSchema),
  asyncHandler(async (req, res) => {
    const entry = await trackingService.updateWeightLog(req.userId, req.params.id, req.body);
    return sendSuccess(res, 200, 'Weight entry updated', { entry });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await trackingService.deleteWeightLog(req.userId, req.params.id);
    return sendSuccess(res, 200, 'Weight entry deleted', result);
  })
);

export default router;
