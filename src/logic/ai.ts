import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { apiKey } from './apiKey';

export { apiKey };

export const MODEL = 'claude-opus-5-5';

const FoodEstimate = z.object({
  items: z.array(z.object({
    name: z.string().describe('Short food name, e.g. "Grilled chicken breast"'),
    amount: z.string().describe('Estimated portion in US units, e.g. "6 oz", "1 cup", "2 large"'),
    calories: z.number(),
    protein_g: z.number(),
    carbs_g: z.number(),
    fat_g: z.number(),
  })),
  confidence: z.enum(['high', 'medium', 'low']),
  notes: z.string().describe('One short sentence on what was hard to judge, or empty'),
});
export type FoodEstimate = z.infer<typeof FoodEstimate>;

const SYSTEM = `You estimate the nutrition of meals for a food log. The user is lifting and tracking calories and protein closely.
Break the meal into its separate foods. For each, estimate the portion from visual cues (plate size, utensils, packaging) and give calories and grams of protein, carbs and fat for that portion.
Account for likely cooking oil, butter, sauces and dressings, which are easy to miss. If the user gives a weight, count or description, trust it over the photo.
Use standard nutrition values (USDA-style). Calories should roughly match 4×protein + 4×carbs + 9×fat. Round calories to the nearest 5 and grams to whole numbers.
If the image contains no food, return an empty items list and say so in notes.`;

export class AiError extends Error {}

export async function estimateMeal(input: { image?: { base64: string; mediaType: 'image/jpeg' }; text?: string }): Promise<FoodEstimate> {
  const key = apiKey.get();
  if (!key) throw new AiError('Add your Anthropic API key in Settings first.');

  // Calling from the browser is acceptable here only because the key belongs to the
  // person using this device. Before sharing the app, move this call behind a server.
  const client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true });

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (input.image) content.push({ type: 'image', source: { type: 'base64', media_type: input.image.mediaType, data: input.image.base64 } });
  content.push({ type: 'text', text: input.text?.trim() ? `Meal details from me: ${input.text.trim()}` : 'Estimate this meal.' });

  try {
    const res = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(FoodEstimate) },
      system: SYSTEM,
      messages: [{ role: 'user', content }],
    });
    if (res.stop_reason === 'refusal') throw new AiError('The model declined to analyze this. Try a different photo or describe the meal.');
    if (res.stop_reason === 'max_tokens') throw new AiError('The answer was cut off. Please try again.');
    if (!res.parsed_output) throw new AiError('Could not read the estimate. Please try again.');
    return res.parsed_output;
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AiError('Your API key was rejected. Check it in Settings.');
    if (e instanceof Anthropic.PermissionDeniedError) throw new AiError('This API key is not allowed to use the model. Check your Anthropic Console account.');
    if (e instanceof Anthropic.RateLimitError) throw new AiError('Too many requests right now. Wait a moment and try again.');
    if (e instanceof Anthropic.BadRequestError && /credit/i.test(e.message)) throw new AiError('Your Anthropic account is out of credit. Add some in the Console.');
    if (e instanceof Anthropic.APIConnectionError) throw new AiError('No connection. Photo estimates need internet; you can still add food manually.');
    if (e instanceof Anthropic.APIError) throw new AiError(`The AI service returned an error (${e.status}). Try again.`);
    throw e;
  }
}
