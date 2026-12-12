/**
 * Standardized error class for AI provider adapters.
 * Enables deterministic fallback decisions in the orchestrator without leaking keys.
 */
export class AIProviderError extends Error {
  /**
   * @param {Object} params
   * @param {'gemini'|'groq'} params.provider
   * @param {'AUTH_INVALID'|'RATE_LIMIT'|'TIMEOUT'|'SERVICE_ERROR'|'PARSE_ERROR'|'UNAVAILABLE'} params.code
   * @param {string} params.message
   * @param {boolean} [params.retryable=false]
   * @param {number} [params.httpStatus=502]
   */
  constructor({ provider, code, message, retryable = false, httpStatus = 502 }) {
    super(message);
    this.name = 'AIProviderError';
    this.provider = provider;
    this.code = code;
    this.retryable = retryable;
    this.httpStatus = httpStatus;
  }
}

/**
 * Parses JSON output from model text, stripping optional markdown fences.
 * @param {string} rawText
 * @param {'gemini'|'groq'} provider
 */
export function parseModelJson(rawText, provider) {
  if (!rawText || typeof rawText !== 'string') {
    throw new AIProviderError({
      provider,
      code: 'PARSE_ERROR',
      message: `${provider} returned an empty response`,
      retryable: true,
    });
  }

  let cleaned = rawText.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    cleaned = fenced[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new AIProviderError({
      provider,
      code: 'PARSE_ERROR',
      message: `${provider} returned invalid JSON format`,
      retryable: true,
    });
  }
}

/**
 * Classifies HTTP status codes or fetch abort/network errors into AIProviderError.
 * @param {'gemini'|'groq'} provider
 * @param {number} status
 * @param {string} [detail]
 */
export function classifyHttpFailure(provider, status, detail = '') {
  if (status === 401 || status === 403) {
    return new AIProviderError({
      provider,
      code: 'AUTH_INVALID',
      message: `${provider} rejected the API key. Please check your key in Settings.`,
      retryable: false,
      httpStatus: 401,
    });
  }
  if (status === 429) {
    return new AIProviderError({
      provider,
      code: 'RATE_LIMIT',
      message: `${provider} rate limit reached. Try again shortly or use fallback.`,
      retryable: true,
      httpStatus: 429,
    });
  }
  if (status === 408 || status === 504) {
    return new AIProviderError({
      provider,
      code: 'TIMEOUT',
      message: `${provider} request timed out.`,
      retryable: true,
      httpStatus: 504,
    });
  }
  if (status >= 500) {
    return new AIProviderError({
      provider,
      code: 'SERVICE_ERROR',
      message: `${provider} service is temporarily unavailable (${status}).`,
      retryable: true,
      httpStatus: 503,
    });
  }

  return new AIProviderError({
    provider,
    code: 'SERVICE_ERROR',
    message: detail || `${provider} request failed with status ${status}`,
    retryable: false,
    httpStatus: 502,
  });
}

/**
 * Executes fetch with an AbortController timeout and normalizes network/timeout failures.
 */
export async function fetchWithTimeout(url, options, timeoutMs, provider) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new AIProviderError({
        provider,
        code: 'TIMEOUT',
        message: `${provider} request timed out after ${Math.round(timeoutMs / 1000)}s`,
        retryable: true,
        httpStatus: 504,
      });
    }
    throw new AIProviderError({
      provider,
      code: 'SERVICE_ERROR',
      message: `${provider} network request failed`,
      retryable: true,
      httpStatus: 503,
    });
  } finally {
    clearTimeout(timer);
  }
}
