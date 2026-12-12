import {
  AIProviderError,
  classifyHttpFailure,
  fetchWithTimeout,
  parseModelJson,
} from './provider.types.js';

const GROQ_API_BASE = 'https://api.groq.com/openai/v1';
const PREFERRED_TEXT_MODELS = [
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-20b',
];
const PREFERRED_VISION_MODELS = [
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'qwen/qwen3.8-27b',
  'meta-models/muse-spark-open',
];

const NON_CHAT_PATTERN = /whisper|orpheus|guard|tts|stt|playai|distil-whisper/i;

/**
 * Fetches active model IDs enabled on the caller's Groq API key.
 * @param {string} apiKey
 * @returns {Promise<string[]>}
 */
async function fetchAvailableGroqModelIds(apiKey) {
  const res = await fetchWithTimeout(
    `${GROQ_API_BASE}/models`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    },
    10000,
    'groq'
  );

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw classifyHttpFailure('groq', res.status, errBody?.error?.message);
  }

  const data = await res.json().catch(() => ({}));
  return (Array.isArray(data.data) ? data.data : [])
    .filter((m) => m?.id && m.active !== false && !NON_CHAT_PATTERN.test(m.id))
    .map((m) => m.id);
}

/**
 * Resolves the ordered list of candidate models accessible on the user's Groq key.
 */
async function resolveCandidateModels(apiKey, requireVision) {
  const available = await fetchAvailableGroqModelIds(apiKey);
  const availableSet = new Set(available);
  const preferred = requireVision ? PREFERRED_VISION_MODELS : PREFERRED_TEXT_MODELS;

  const matchedPreferred = preferred.filter((id) => availableSet.has(id));
  if (matchedPreferred.length > 0) {
    return matchedPreferred;
  }

  if (requireVision) {
    // Include any vision-named model available on the key
    const dynamicVision = available.filter((id) =>
      /vision|scout|maverick|qwen3\.8|muse-spark|llava/i.test(id)
    );
    if (dynamicVision.length > 0) return dynamicVision;
    throw new AIProviderError({
      provider: 'groq',
      code: 'UNAVAILABLE',
      message:
        'No vision-capable Groq model is enabled for your Groq API key. Enable a vision model in Groq Console or add a Gemini key.',
      retryable: false,
      httpStatus: 400,
    });
  }

  if (available.length > 0) {
    return available.slice(0, 3);
  }

  throw new AIProviderError({
    provider: 'groq',
    code: 'UNAVAILABLE',
    message: 'No active chat models are available on your Groq API key.',
    retryable: false,
    httpStatus: 400,
  });
}

async function callGroqChat({ apiKey, models, messages, responseFormat, temperature, timeoutMs }) {
  let lastError = null;

  for (const model of models) {
    const body = {
      model,
      messages,
      temperature,
    };
    if (responseFormat) {
      body.response_format = responseFormat;
    }

    const res = await fetchWithTimeout(
      `${GROQ_API_BASE}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      },
      timeoutMs,
      'groq'
    );

    if (res.ok) {
      const data = await res.json();
      return { model, data };
    }

    const errBody = await res.json().catch(() => ({}));
    const msg = errBody?.error?.message || '';

    // Try next candidate if this model is unavailable or unsupported for response_format
    if (
      res.status === 404 ||
      (res.status === 400 && /does not exist|do not have access|not supported|model/i.test(msg))
    ) {
      lastError = classifyHttpFailure('groq', res.status, msg);
      continue;
    }

    throw classifyHttpFailure('groq', res.status, msg);
  }

  throw (
    lastError ||
    new AIProviderError({
      provider: 'groq',
      code: 'SERVICE_ERROR',
      message: 'All available Groq models rejected the request.',
      retryable: false,
    })
  );
}

/**
 * Groq API Adapter (OpenAI-compatible REST interface).
 * Dynamically discovers enabled models on the user's Groq API key.
 */
export const groqAdapter = {
  provider: 'groq',
  defaultModel: PREFERRED_TEXT_MODELS[0],
  visionModel: PREFERRED_VISION_MODELS[0],

  /**
   * Tests whether the supplied Groq API key is valid and reachable.
   * @param {string} apiKey
   */
  async testConnection(apiKey) {
    const available = await fetchAvailableGroqModelIds(apiKey);
    const chosen =
      PREFERRED_TEXT_MODELS.find((id) => available.includes(id)) || available[0] || null;

    return {
      ok: true,
      provider: 'groq',
      model: chosen,
      availableModelsCount: available.length,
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
    const models = await resolveCandidateModels(apiKey, Boolean(imageBase64));
    const userContent = imageBase64
      ? [
          { type: 'text', text: userPrompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:${imageMimeType};base64,${imageBase64}`,
            },
          },
        ]
      : userPrompt;

    const { model, data } = await callGroqChat({
      apiKey,
      models,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent },
      ],
      responseFormat: { type: 'json_object' },
      temperature: 0.2,
      timeoutMs,
    });

    const rawText = data?.choices?.[0]?.message?.content || '';

    return {
      provider: 'groq',
      model,
      json: parseModelJson(rawText, 'groq'),
    };
  },

  /**
   * Generates conversational response text for the AI Nutrition Assistant.
   */
  async generateChatText({ apiKey, systemPrompt, messages, timeoutMs = 25000 }) {
    const models = await resolveCandidateModels(apiKey, false);

    const { model, data } = await callGroqChat({
      apiKey,
      models,
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
      ],
      temperature: 0.4,
      timeoutMs,
    });

    const text = data?.choices?.[0]?.message?.content?.trim() || '';

    if (!text) {
      throw new AIProviderError({
        provider: 'groq',
        code: 'SERVICE_ERROR',
        message: 'Groq returned an empty reply.',
        retryable: true,
      });
    }

    return {
      provider: 'groq',
      model,
      text,
    };
  },
};
