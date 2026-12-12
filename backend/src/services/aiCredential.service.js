import { ApiCredential } from '../models/ApiCredential.model.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { decryptSecret, encryptSecret, maskKeyLast4 } from './encryption.service.js';
import { geminiAdapter } from './ai/gemini.adapter.js';
import { groqAdapter } from './ai/groq.adapter.js';

const PROVIDERS = ['gemini', 'groq'];

const ADAPTERS = {
  gemini: geminiAdapter,
  groq: groqAdapter,
};

function formatProviderSummary(provider, cred) {
  if (!cred) {
    return {
      provider,
      configured: false,
      maskedKey: null,
      keyLast4: null,
      status: 'not_configured',
      lastTestedAt: null,
      lastError: null,
    };
  }

  return {
    provider,
    configured: true,
    maskedKey: maskKeyLast4(cred.keyLast4),
    keyLast4: cred.keyLast4,
    status: cred.status,
    lastTestedAt: cred.lastTestedAt,
    lastError: cred.lastError,
  };
}

/**
 * Lists masked AI provider status and routing mode for the authenticated user.
 */
export async function getProvidersStatus(userId) {
  const [user, credentials] = await Promise.all([
    User.findById(userId),
    ApiCredential.find({ userId }),
  ]);

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const byProvider = new Map(credentials.map((c) => [c.provider, c]));

  return {
    aiMode: user.settings?.aiMode || 'auto',
    providers: PROVIDERS.map((p) => formatProviderSummary(p, byProvider.get(p))),
  };
}

/**
 * Encrypts and stores/updates a user's API key for Gemini or Groq.
 */
export async function saveProviderKey(userId, provider, apiKey) {
  if (!PROVIDERS.includes(provider)) {
    throw new ApiError(400, 'Unsupported AI provider');
  }

  const encrypted = encryptSecret(apiKey);

  const credential = await ApiCredential.findOneAndUpdate(
    { userId, provider },
    {
      userId,
      provider,
      encryptedKey: encrypted.encryptedKey,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      keyLast4: encrypted.keyLast4,
      status: 'untested',
      lastError: null,
      lastTestedAt: null,
    },
    { new: true, upsert: true, runValidators: true }
  );

  return formatProviderSummary(provider, credential);
}

/**
 * Deletes/revokes a user's stored API key for a provider.
 */
export async function deleteProviderKey(userId, provider) {
  if (!PROVIDERS.includes(provider)) {
    throw new ApiError(400, 'Unsupported AI provider');
  }

  await ApiCredential.deleteOne({ userId, provider });
  return formatProviderSummary(provider, null);
}

/**
 * Tests connection for a saved API credential (or an optional supplied key)
 * and updates stored connection status when testing a saved credential.
 */
export async function testProviderConnection(userId, provider, optionalKey = null, adapterOverride = null) {
  if (!PROVIDERS.includes(provider)) {
    throw new ApiError(400, 'Unsupported AI provider');
  }

  const adapter = adapterOverride || ADAPTERS[provider];
  const savedCred = await ApiCredential.findOne({ userId, provider }).select(
    '+encryptedKey +iv +authTag'
  );

  let keyToTest = optionalKey?.trim() || null;
  if (!keyToTest) {
    if (!savedCred) {
      throw new ApiError(404, `No ${provider} API key configured. Save a key first.`);
    }
    keyToTest = decryptSecret({
      encryptedKey: savedCred.encryptedKey,
      iv: savedCred.iv,
      authTag: savedCred.authTag,
    });
  }

  try {
    const result = await adapter.testConnection(keyToTest);

    if (savedCred && !optionalKey) {
      savedCred.status = 'connected';
      savedCred.lastTestedAt = new Date();
      savedCred.lastError = null;
      await savedCred.save();
    }

    return {
      connected: true,
      provider,
      model: result.model,
      summary: savedCred && !optionalKey ? formatProviderSummary(provider, savedCred) : null,
    };
  } catch (err) {
    const nextStatus =
      err?.code === 'RATE_LIMIT'
        ? 'rate_limited'
        : err?.code === 'AUTH_INVALID'
          ? 'invalid'
          : 'invalid';

    if (savedCred && !optionalKey) {
      savedCred.status = nextStatus;
      savedCred.lastTestedAt = new Date();
      savedCred.lastError = err.message || 'Connection test failed';
      await savedCred.save();
    }

    return {
      connected: false,
      provider,
      error: err.message || 'Connection test failed',
      code: err.code || 'SERVICE_ERROR',
      summary: savedCred && !optionalKey ? formatProviderSummary(provider, savedCred) : null,
    };
  }
}

/**
 * Updates user's AI routing mode (auto | gemini_only | groq_only).
 */
export async function updateAiMode(userId, aiMode) {
  const user = await User.findByIdAndUpdate(
    userId,
    { 'settings.aiMode': aiMode },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  return {
    aiMode: user.settings.aiMode,
    user: user.toPublicJSON(),
  };
}

/**
 * Internal helper used by the AI orchestrator to retrieve decrypted keys.
 */
export async function getDecryptedCredentialsMap(userId) {
  const creds = await ApiCredential.find({ userId }).select('+encryptedKey +iv +authTag');
  const map = new Map();

  for (const cred of creds) {
    map.set(
      cred.provider,
      decryptSecret({
        encryptedKey: cred.encryptedKey,
        iv: cred.iv,
        authTag: cred.authTag,
      })
    );
  }

  return map;
}
