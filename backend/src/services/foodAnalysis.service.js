import { computeMealTotals } from '../models/foodItem.schema.js';
import { User } from '../models/User.model.js';
import { ApiError } from '../utils/ApiError.js';
import { describeDietaryPreference } from '../utils/dietary.js';
import { runOrchestratedAI } from './ai/orchestrator.service.js';

const VALID_MEAL_TYPES = ['breakfast', 'lunch', 'evening_snacks', 'dinner', 'custom'];

const FOOD_ANALYSIS_SYSTEM_PROMPT = `You are MacroMate AI, an expert clinical and culinary nutrition analyst specializing in both Indian and global cuisines.
Your task is to analyze a food photo, a text description, or both, and return a strictly structured JSON object identifying each individual food item and its approximate nutritional values.

CRITICAL GUIDELINES:
1. Recognize multiple items in a single plate/thali (e.g., roti, chapati, paratha, dal, rajma, chole, paneer sabzi, bhindi, jeera rice, biryani, poha, idli, dosa, sambar, chutney, curd, salad, snacks, beverages).
2. Always treat image-based portion and calorie values as approximate estimates. Never pretend to know exact hidden ingredients (like oil/ghee quantity).
3. If an item or portion size is ambiguous (e.g. unclear bowl size, hidden stuffing, unknown oil/sugar), set "needsClarification": true and include concise, helpful "clarificationQuestions".
4. Always include a brief "disclaimer" reminding the user that image-based estimates are approximate and should be reviewed before saving.
5. Return ONLY valid JSON matching this exact schema:
{
  "mealTitle": "string (short meal summary, e.g. 'Indian Thali')",
  "suggestedMealType": "breakfast | lunch | evening_snacks | dinner | custom",
  "items": [
    {
      "name": "string",
      "quantity": number,
      "unit": "string (e.g. piece, bowl, cup, g, ml, plate, tbsp)",
      "calories": number,
      "protein": number,
      "carbs": number,
      "fat": number,
      "fibre": number,
      "sugar": number,
      "isEstimated": true
    }
  ],
  "needsClarification": boolean,
  "clarificationQuestions": ["string"],
  "disclaimer": "string"
}`;

/**
 * Strips optional data URL prefix and extracts raw base64 + mimeType.
 */
export function parseBase64Image(input, fallbackMime = 'image/jpeg') {
  if (!input) return { base64: null, mimeType: fallbackMime };
  const match = input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: fallbackMime, base64: input };
}

/**
 * Normalizes Gemini or Groq food analysis JSON into one consistent contract
 * and recomputes totals deterministically.
 */
export function normalizeFoodAnalysisResult(rawJson, meta = {}) {
  const rawItems = Array.isArray(rawJson?.items) ? rawJson.items : [];

  const round1 = (val) => Math.max(0, Math.round((Number(val) || 0) * 10) / 10);

  const items = rawItems
    .filter((item) => item && typeof item.name === 'string' && item.name.trim())
    .map((item) => ({
      name: item.name.trim().slice(0, 160),
      quantity: Math.max(0.1, round1(item.quantity || 1)),
      unit: (typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim() : 'serving').slice(
        0,
        40
      ),
      calories: Math.max(0, Math.round(Number(item.calories) || 0)),
      protein: round1(item.protein),
      carbs: round1(item.carbs),
      fat: round1(item.fat),
      fibre: round1(item.fibre),
      sugar: round1(item.sugar),
      isEstimated: item.isEstimated !== false,
    }));

  const suggestedMealType = VALID_MEAL_TYPES.includes(rawJson?.suggestedMealType)
    ? rawJson.suggestedMealType
    : 'custom';

  const clarificationQuestions = Array.isArray(rawJson?.clarificationQuestions)
    ? rawJson.clarificationQuestions.filter((q) => typeof q === 'string' && q.trim())
    : [];

  const totals = computeMealTotals(items);

  return {
    mealTitle:
      typeof rawJson?.mealTitle === 'string' && rawJson.mealTitle.trim()
        ? rawJson.mealTitle.trim().slice(0, 140)
        : 'Analyzed Meal',
    suggestedMealType,
    items,
    totals,
    needsClarification: Boolean(rawJson?.needsClarification) || clarificationQuestions.length > 0 || items.length === 0,
    clarificationQuestions:
      items.length === 0 && clarificationQuestions.length === 0
        ? ['Could you describe the items or portion sizes in this meal more clearly?']
        : clarificationQuestions,
    disclaimer:
      typeof rawJson?.disclaimer === 'string' && rawJson.disclaimer.trim()
        ? rawJson.disclaimer.trim()
        : 'Image and text nutrition values are approximate estimates. Review and adjust portions before saving.',
    aiMeta: {
      providerUsed: meta.provider || 'gemini',
      modelUsed: meta.model || null,
      fallbackUsed: Boolean(meta.fallbackUsed),
      fallbackReason: meta.fallbackReason || null,
      attemptedProviders: meta.attemptedProviders || [],
    },
  };
}

/**
 * Runs AI food recognition via the Gemini -> Groq orchestrator.
 */
export async function analyzeFoodInput(
  userId,
  { description = '', imageBase64 = '', imageMimeType = 'image/jpeg', clarification = '' },
  orchestratorFn = runOrchestratedAI
) {
  if (!description.trim() && !imageBase64.trim()) {
    throw new ApiError(400, 'Provide a food image, a text description, or both.');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const { base64, mimeType } = parseBase64Image(imageBase64.trim(), imageMimeType);

  const promptLines = [
    `User dietary profile: ${describeDietaryPreference(user.dietaryPreference)}.`,
    description.trim()
      ? `User meal description: "${description.trim()}"`
      : 'No text description provided; identify all visible food items from the image.',
  ];

  if (clarification.trim()) {
    promptLines.push(`Additional user clarification: "${clarification.trim()}"`);
  }

  if (base64) {
    promptLines.push(
      'Analyze the attached food image together with the text context above and return normalized JSON.'
    );
  }

  const aiResult = await orchestratorFn({
    userId,
    operation: 'generateStructuredJson',
    payload: {
      systemPrompt: FOOD_ANALYSIS_SYSTEM_PROMPT,
      userPrompt: promptLines.join('\n'),
      imageBase64: base64 || undefined,
      imageMimeType: mimeType,
      timeoutMs: 28000,
    },
  });

  return normalizeFoodAnalysisResult(aiResult.json, aiResult);
}
