import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const DEFAULT_GENERATION_MODEL =
  process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const FALLBACK_GENERATION_MODELS = [
  DEFAULT_GENERATION_MODEL,
  'gemini-3.8-flash',
  'gemini-3.7-flash',
  'gemini-3.5-flash',
].filter((v, i, a) => a.indexOf(v) === i);

const DEFAULT_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please set it in environment variables.'
    );
  }
  return new GoogleGenAI({ apiKey });
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: { maxRetries?: number; baseDelayMs?: number } = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 800;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

export async function generateStructuredJSON<T>(params: {
  prompt: string;
  schema: z.ZodType<T>;
  model?: string;
}): Promise<{ data: T; modelUsed: string }> {
  const client = getGeminiClient();
  const modelsToTry = params.model
    ? [params.model]
    : FALLBACK_GENERATION_MODELS;

  let responseText = '';
  let usedModel = modelsToTry[0];
  let lastErr: unknown;

  for (const model of modelsToTry) {
    try {
      responseText = await withRetry(
        async () => {
          const response = await client.models.generateContent({
            model,
            contents: params.prompt,
            config: {
              responseMimeType: 'application/json',
              temperature: 0.2,
            },
          });
          const text = response.text;
          if (!text) {
            throw new Error('Gemini returned an empty response.');
          }
          return text;
        },
        { maxRetries: 1, baseDelayMs: 500 }
      );
      usedModel = model;
      break;
    } catch (err) {
      lastErr = err;
    }
  }

  if (!responseText) {
    throw lastErr instanceof Error
      ? lastErr
      : new Error('All Gemini generation models failed.');
  }

  const cleaned = responseText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const parsedJson = JSON.parse(cleaned);
  const validated = params.schema.parse(parsedJson);
  return { data: validated, modelUsed: usedModel };
}

export async function generateAIText(params: {
  prompt: string;
  model?: string;
}): Promise<{ text: string; modelUsed: string }> {
  const client = getGeminiClient();
  const modelsToTry = params.model
    ? [params.model]
    : FALLBACK_GENERATION_MODELS;

  let lastErr: unknown;
  for (const model of modelsToTry) {
    try {
      const text = await withRetry(
        async () => {
          const response = await client.models.generateContent({
            model,
            contents: params.prompt,
            config: {
              temperature: 0.3,
            },
          });
          if (!response.text) {
            throw new Error('Gemini returned an empty text response.');
          }
          return response.text.trim();
        },
        { maxRetries: 1, baseDelayMs: 500 }
      );
      return { text, modelUsed: model };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('All Gemini text generation models failed.');
}

export async function generateEmbedding(text: string): Promise<{
  embedding: number[];
  embeddingModel: string;
}> {
  const client = getGeminiClient();
  const modelsToTry = [DEFAULT_EMBEDDING_MODEL, 'gemini-embedding-2'].filter(
    (v, i, a) => a.indexOf(v) === i
  );

  let lastErr: unknown;
  for (const model of modelsToTry) {
    try {
      const values = await withRetry(async () => {
        const res = await client.models.embedContent({
          model,
          contents: text,
        });
        const vec = res.embeddings?.[0]?.values;
        if (!vec || vec.length === 0) {
          throw new Error(`Embedding model ${model} returned empty vector.`);
        }
        return vec;
      });
      return { embedding: values, embeddingModel: model };
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('Failed to generate embedding with Gemini.');
}
