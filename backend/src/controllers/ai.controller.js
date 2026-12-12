import * as aiCredentialService from '../services/aiCredential.service.js';
import * as foodAnalysisService from '../services/foodAnalysis.service.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export async function listProviders(req, res) {
  const result = await aiCredentialService.getProvidersStatus(req.userId);
  return sendSuccess(res, 200, 'AI provider status fetched', result);
}

export async function saveProviderKey(req, res) {
  const providerSummary = await aiCredentialService.saveProviderKey(
    req.userId,
    req.params.provider,
    req.body.apiKey
  );
  return sendSuccess(res, 200, `${req.params.provider} API key saved securely`, {
    provider: providerSummary,
  });
}

export async function deleteProviderKey(req, res) {
  const providerSummary = await aiCredentialService.deleteProviderKey(
    req.userId,
    req.params.provider
  );
  return sendSuccess(res, 200, `${req.params.provider} API key removed`, {
    provider: providerSummary,
  });
}

export async function testProviderConnection(req, res) {
  const result = await aiCredentialService.testProviderConnection(
    req.userId,
    req.params.provider,
    req.body?.apiKey || null
  );
  return sendSuccess(
    res,
    200,
    result.connected
      ? `${req.params.provider} connection verified`
      : `${req.params.provider} connection check failed`,
    result
  );
}

export async function updateAiMode(req, res) {
  const result = await aiCredentialService.updateAiMode(req.userId, req.body.aiMode);
  return sendSuccess(res, 200, 'AI routing mode updated', result);
}

export async function analyzeFood(req, res) {
  const result = await foodAnalysisService.analyzeFoodInput(req.userId, req.body);
  return sendSuccess(res, 200, 'Food analyzed successfully', result);
}
