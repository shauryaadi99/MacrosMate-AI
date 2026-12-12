import { describe, expect, it, vi } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  maskKeyLast4,
} from '../src/services/encryption.service.js';
import {
  AIProviderError,
  classifyHttpFailure,
  parseModelJson,
} from '../src/services/ai/provider.types.js';
import {
  resolveProviderOrder,
  runOrchestratedAI,
} from '../src/services/ai/orchestrator.service.js';
import { geminiAdapter } from '../src/services/ai/gemini.adapter.js';
import { groqAdapter } from '../src/services/ai/groq.adapter.js';
import { User } from '../src/models/User.model.js';

describe('Chapter 3 Unit Tests — Encryption, AI Adapters & Orchestrator', () => {
  it('encrypts and decrypts API secrets with AES-256-GCM and masks last 4 chars', () => {
    const rawKey = 'AIzaSyDemoSecretKey1234567890abcd';
    const encrypted = encryptSecret(rawKey);

    expect(encrypted.encryptedKey).not.toContain(rawKey);
    expect(encrypted.keyLast4).toBe('abcd');
    expect(maskKeyLast4(encrypted.keyLast4)).toBe('••••••••abcd');

    const decrypted = decryptSecret(encrypted);
    expect(decrypted).toBe(rawKey);

    // Tampered authTag must fail authentication
    expect(() =>
      decryptSecret({
        ...encrypted,
        authTag: '0'.repeat(encrypted.authTag.length),
      })
    ).toThrow();
  });

  it('parses structured JSON from raw or markdown-fenced model output', () => {
    expect(parseModelJson('{"items":[{"name":"Roti"}]}', 'gemini')).toEqual({
      items: [{ name: 'Roti' }],
    });

    expect(
      parseModelJson('```json\n{"items":[{"name":"Dal"}]}\n```', 'groq')
    ).toEqual({
      items: [{ name: 'Dal' }],
    });

    expect(() => parseModelJson('not valid json', 'gemini')).toThrow(AIProviderError);
  });

  it('classifies HTTP provider failures accurately', () => {
    const authErr = classifyHttpFailure('gemini', 401);
    expect(authErr.code).toBe('AUTH_INVALID');
    expect(authErr.retryable).toBe(false);

    const rateErr = classifyHttpFailure('groq', 429);
    expect(rateErr.code).toBe('RATE_LIMIT');
    expect(rateErr.retryable).toBe(true);
  });

  it('resolves strict provider ordering based on aiMode', () => {
    expect(resolveProviderOrder('auto')).toEqual(['gemini', 'groq']);
    expect(resolveProviderOrder('gemini_only')).toEqual(['gemini']);
    expect(resolveProviderOrder('groq_only')).toEqual(['groq']);
  });

  it('uses Gemini first in auto mode and automatically falls back to Groq on failure', async () => {
    const findSpy = vi.spyOn(User, 'findById').mockResolvedValue({
      _id: 'user-1',
      settings: { aiMode: 'auto' },
    });

    const geminiCall = vi
      .fn()
      .mockRejectedValue(
        new AIProviderError({
          provider: 'gemini',
          code: 'RATE_LIMIT',
          message: 'Quota exceeded',
          retryable: true,
        })
      );
    const groqCall = vi.fn().mockResolvedValue({
      provider: 'groq',
      model: 'llama',
      json: { items: [{ name: 'Idli' }] },
    });

    const result = await runOrchestratedAI({
      userId: 'user-1',
      operation: 'generateStructuredJson',
      payload: { systemPrompt: 'sys', userPrompt: 'usr' },
      adapters: {
        gemini: { generateStructuredJson: geminiCall },
        groq: { generateStructuredJson: groqCall },
      },
      credentialsLoader: async () =>
        new Map([
          ['gemini', 'gem-key'],
          ['groq', 'groq-key'],
        ]),
    });

    expect(geminiCall).toHaveBeenCalledTimes(1);
    expect(groqCall).toHaveBeenCalledTimes(1);
    expect(result.provider).toBe('groq');
    expect(result.fallbackUsed).toBe(true);
    expect(result.attemptedProviders).toEqual(['gemini', 'groq']);

    findSpy.mockRestore();
  });

  it('retries transient errors once and never silently switches when gemini_only is selected', async () => {
    const findSpy = vi.spyOn(User, 'findById').mockResolvedValue({
      _id: 'user-2',
      settings: { aiMode: 'gemini_only' },
    });

    const geminiCall = vi.fn().mockRejectedValue(
      new AIProviderError({
        provider: 'gemini',
        code: 'TIMEOUT',
        message: 'Timed out',
        retryable: true,
      })
    );
    const groqCall = vi.fn().mockResolvedValue({ provider: 'groq', json: {} });

    await expect(
      runOrchestratedAI({
        userId: 'user-2',
        operation: 'generateStructuredJson',
        payload: { systemPrompt: 'sys', userPrompt: 'usr' },
        adapters: {
          gemini: { generateStructuredJson: geminiCall },
          groq: { generateStructuredJson: groqCall },
        },
        credentialsLoader: async () =>
          new Map([
            ['gemini', 'gem-key'],
            ['groq', 'groq-key'],
          ]),
      })
    ).rejects.toMatchObject({ statusCode: 502 });

    // 1 initial attempt + 1 bounded retry = 2 calls; Groq never called
    expect(geminiCall).toHaveBeenCalledTimes(2);
    expect(groqCall).not.toHaveBeenCalled();

    findSpy.mockRestore();
  });

  it('falls back across Gemini model candidates when a model is deprecated', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { message: 'This model is no longer available' },
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: '{"mealTitle":"Poha","items":[]}' }] } },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const res = await geminiAdapter.generateStructuredJson({
      apiKey: 'AQ.test-key-123456',
      systemPrompt: 'sys',
      userPrompt: 'usr',
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(res.model).toBe('gemini-flash-latest');
    expect(res.json.mealTitle).toBe('Poha');

    fetchSpy.mockRestore();
  });

  it('selects an accessible Groq model dynamically from /models', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              { id: 'whisper-large-v3', active: true },
              { id: 'llama-3.1-8b-instant', active: true },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"mealTitle":"Idli","items":[]}' } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const res = await groqAdapter.generateStructuredJson({
      apiKey: 'gsk_test_123456',
      systemPrompt: 'sys',
      userPrompt: 'usr',
    });

    expect(res.model).toBe('llama-3.1-8b-instant');
    expect(res.json.mealTitle).toBe('Idli');

    fetchSpy.mockRestore();
  });
});
