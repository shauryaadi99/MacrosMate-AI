import {
  AIProviderError,
  classifyHttpFailure,
  fetchWithTimeout,
  parseModelJson,
} from './provider.types.js';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const GEMINI_MODEL_CANDIDATES = ['gemini-3.5-flash-lite', 'gemini-flash-latest'];

function isModelRetryableCandidateError(status, message = '') {
  return (
    status === 404 ||
    status === 429 ||
    status === 503 ||
    (status === 400 &&
      /no longer available|not found|not supported|unknown model/i.test(message))
  );
}

/**
 * Executes a Gemini generateContent call trying prioritized model IDs
 * if an older/deprecated model ID is rejected for the caller's API key.
 */
async function callGeminiGenerate({ apiKey, body, timeoutMs }) {
  let lastError = null;

  for (const model of GEMINI_MODEL_CANDIDATES) {
    const res = await fetchWithTimeout(
      `${GEMINI_API_BASE}/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(body),
      },
      timeoutMs,
      'gemini'
    );

    if (res.ok) {
      const data = await res.json();
      return { model, data };
    }

    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || '';

    if (res.status === 400 && /api[_ ]?key/i.test(msg)) {
      throw new AIProviderError({
        provider: 'gemini',
        code: 'AUTH_INVALID',
        message: 'Gemini API key is invalid.',
        retryable: false,
        httpStatus: 401,
      });
    }

    if (isModelRetryableCandidateError(res.status, msg)) {
      lastError = classifyHttpFailure('gemini', res.status, msg);
      continue;
    }

    throw classifyHttpFailure('gemini', res.status, msg);
  }

  throw (
    lastError ||
    new AIProviderError({
      provider: 'gemini',
      code: 'SERVICE_ERROR',
      message: 'No compatible Gemini Flash model was available for this API key.',
      retryable: false,
    })
  );
}

/**
 * Google Gemini Adapter.
 * Isolated behind a uniform provider interface for easy extensibility.
 */
export const geminiAdapter = {
  provider: 'gemini',
  defaultModel: GEMINI_MODEL_CANDIDATES[0],

  /**
   * Tests whether the supplied Gemini API key is valid and reachable.
   * @param {string} apiKey
   */
  async testConnection(apiKey) {
    const res = await fetchWithTimeout(
      `${GEMINI_API_BASE}/models?pageSize=5`,
      {
        method: 'GET',
        headers: {
          'x-goog-api-key': apiKey,
        },
      },
      10000,
      'gemini'
    );

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const msg = errBody?.error?.message || '';
      if (res.status === 400 && /api[_ ]?key/i.test(msg)) {
        throw new AIProviderError({
          provider: 'gemini',
          code: 'AUTH_INVALID',
          message: 'Gemini API key is invalid.',
          retryable: false,
          httpStatus: 401,
        });
      }
      throw classifyHttpFailure('gemini', res.status, msg);
    }

    const data = await res.json().catch(() => ({}));
    return {
      ok: true,
      provider: 'gemini',
      model: GEMINI_MODEL_CANDIDATES[0],
      availableModelsCount: Array.isArray(data.models) ? data.models.length : 0,
    };
  },

  /**
   * Generates normalized JSON output from text and/or base64 image input.
   */
  async generateStructuredJson({
    apiKey,
    systemPrompt,
    userPrompt,
    imageBase64,
    imageMimeType = 'image/jpeg',
    timeoutMs = 25000,
  }) {
    const parts = [{ text: userPrompt }];
    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: imageBase64,
        },
      });
    }

    const body = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts,
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    };

    const { model, data } = await callGeminiGenerate({ apiKey, body, timeoutMs });
    const rawText =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';

    return {
      provider: 'gemini',
      model,
      json: parseModelJson(rawText, 'gemini'),
    };
  },

  /**
   * Generates conversational response text for the AI Nutrition Assistant.
   */
  async generateChatText({ apiKey, systemPrompt, messages, timeoutMs = 25000 }) {
    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const { model, data } = await callGeminiGenerate({
      apiKey,
      body: {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.4 },
      },
      timeoutMs,
    });

    const text =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim() || '';

    if (!text) {
      throw new AIProviderError({
        provider: 'gemini',
        code: 'SERVICE_ERROR',
        message: 'Gemini returned an empty reply.',
        retryable: true,
      });
    }

    return {
      provider: 'gemini',
      model,
      text,
    };
  },
};
