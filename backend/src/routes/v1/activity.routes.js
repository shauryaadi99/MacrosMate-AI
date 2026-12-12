import { Router } from 'express';
import * as trackingService from '../../services/tracking.service.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { createActivitySchema } from '../../validators/tracking.validator.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await trackingService.listActivityLogs(req.userId, {
      dateKey: req.query.date,
    });
    return sendSuccess(res, 200, 'Activity logs fetched', data);
  })
);

router.post(
  '/',
  validate(createActivitySchema),
  asyncHandler(async (req, res) => {
    const entry = await trackingService.addActivityLog(req.userId, req.body);
    return sendSuccess(res, 201, 'Activity logged', { entry });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await trackingService.deleteActivityLog(req.userId, req.params.id);
    return sendSuccess(res, 200, 'Activity entry deleted', result);
  })
);

export default router;
