import { z } from 'zod';

export const providerParamSchema = z.object({
  provider: z.enum(['gemini', 'groq']),
});

export const saveProviderKeySchema = z.object({
  apiKey: z
    .string()
    .trim()
    .min(10, 'API key looks too short')
    .max(300, 'API key exceeds maximum length'),
});

export const testProviderSchema = z
  .object({
    apiKey: z.string().trim().min(10).max(300).optional(),
  })
  .optional()
  .default({});

export const updateAiModeSchema = z.object({
  aiMode: z.enum(['auto', 'gemini_only', 'groq_only']),
});

export const analyzeFoodSchema = z
  .object({
    description: z.string().trim().max(1500).optional().default(''),
    imageBase64: z.string().max(8 * 1024 * 1024, 'Image payload exceeds 8MB limit').optional().default(''),
    imageMimeType: z
      .enum(['image/jpeg', 'image/png', 'image/webp'])
      .optional()
      .default('image/jpeg'),
    clarification: z.string().trim().max(600).optional().default(''),
  })
  .refine((data) => Boolean(data.description.trim() || data.imageBase64.trim()), {
    message: 'Provide a food image, a text description, or both.',
  });
