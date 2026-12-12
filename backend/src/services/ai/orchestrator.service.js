import { User } from '../../models/User.model.js';
import { ApiError } from '../../utils/ApiError.js';
import { getDecryptedCredentialsMap } from '../aiCredential.service.js';
import { geminiAdapter } from './gemini.adapter.js';
import { groqAdapter } from './groq.adapter.js';

const DEFAULT_ADAPTERS = {
  gemini: geminiAdapter,
  groq: groqAdapter,
};

/**
 * Resolves the ordered list of providers permitted by the user's AI mode.
 * Never silently switches providers when gemini_only or groq_only is selected.
 * @param {'auto'|'gemini_only'|'groq_only'} aiMode
 * @returns {Array<'gemini'|'groq'>}
 */
export function resolveProviderOrder(aiMode = 'auto') {
  if (aiMode === 'gemini_only') return ['gemini'];
  if (aiMode === 'groq_only') return ['groq'];
  return ['gemini', 'groq'];
}

/**
 * Executes an adapter call with bounded retries (max 1 retry on transient retryable errors).
 */
async function executeWithBoundedRetry(fn, maxRetries = 1) {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const canRetry = Boolean(err?.retryable) && err?.code !== 'RATE_LIMIT';
      if (!canRetry || attempt >= maxRetries) {
        throw err;
      }
      attempt += 1;
    }
  }
}

/**
 * Orchestrates AI requests across Gemini (primary) and Groq (fallback)
 * according to the user's configured AI mode and encrypted credentials.
 */
export async function runOrchestratedAI({
  userId,
  operation,
  payload,
  adapters = DEFAULT_ADAPTERS,
  credentialsLoader = getDecryptedCredentialsMap,
}) {
  const [user, credentialsMap] = await Promise.all([
    User.findById(userId),
    credentialsLoader(userId),
  ]);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const aiMode = user.settings?.aiMode || 'auto';
  const order = resolveProviderOrder(aiMode);

  const configuredOrder = order.filter((provider) => credentialsMap.has(provider));
  if (configuredOrder.length === 0) {
    const requiredText =
      aiMode === 'gemini_only'
        ? 'Google Gemini API key'
        : aiMode === 'groq_only'
          ? 'Groq API key'
          : 'Google Gemini or Groq API key';
    throw new ApiError(
      400,
      `No ${requiredText} configured. Add your API key in Settings → AI Providers to use AI features.`
    );
  }

  const failures = [];

  for (const provider of configuredOrder) {
    const adapter = adapters[provider];
    const apiKey = credentialsMap.get(provider);

    try {
      const result = await executeWithBoundedRetry(
        () => adapter[operation]({ ...payload, apiKey }),
        1
      );

      return {
        ...result,
        aiMode,
        fallbackUsed: configuredOrder.indexOf(provider) > 0,
        fallbackReason:
          failures.length > 0
            ? failures.map((f) => `${f.provider}: ${f.message}`).join(' | ')
            : null,
        attemptedProviders: [...failures.map((f) => f.provider), provider],
      };
    } catch (err) {
      failures.push({
        provider,
        code: err?.code || 'SERVICE_ERROR',
        message: err?.message || `${provider} failed`,
      });
    }
  }

  const summary = failures.map((f) => `${f.provider}: ${f.message}`).join(' | ');
  throw new ApiError(
    502,
    `AI analysis failed across available provider(s). Your input has been preserved—please retry. (${summary})`,
    failures
  );
}
