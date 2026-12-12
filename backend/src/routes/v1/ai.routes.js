import { Router } from 'express';
import * as aiController from '../../controllers/ai.controller.js';
import * as assistantService from '../../services/nutritionAssistant.service.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import {
  analyzeFoodSchema,
  providerParamSchema,
  saveProviderKeySchema,
  testProviderSchema,
  updateAiModeSchema,
} from '../../validators/ai.validator.js';

const router = Router();

router.use(requireAuth);

router.post('/analyze-food', validate(analyzeFoodSchema), asyncHandler(aiController.analyzeFood));
router.post(
  '/assistant',
  validate(assistantService.assistantChatSchema),
  asyncHandler(async (req, res) => {
    const result = await assistantService.askNutritionAssistant(req.userId, req.body.messages);
    return sendSuccess(res, 200, 'Assistant response generated', result);
  })
);
router.post(
  '/meal-recommendations',
  asyncHandler(async (req, res) => {
    const result = await assistantService.generateMealRecommendations(req.userId);
    return sendSuccess(res, 200, 'Meal recommendations generated', result);
  })
);
router.get('/providers', asyncHandler(aiController.listProviders));
router.put('/mode', validate(updateAiModeSchema), asyncHandler(aiController.updateAiMode));
router.put(
  '/providers/:provider',
  validate(providerParamSchema, 'params'),
  validate(saveProviderKeySchema),
  asyncHandler(aiController.saveProviderKey)
);
router.delete(
  '/providers/:provider',
  validate(providerParamSchema, 'params'),
  asyncHandler(aiController.deleteProviderKey)
);
router.post(
  '/providers/:provider/test',
  validate(providerParamSchema, 'params'),
  validate(testProviderSchema),
  asyncHandler(aiController.testProviderConnection)
);

export default router;
