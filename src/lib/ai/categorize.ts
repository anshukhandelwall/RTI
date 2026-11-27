import { z } from 'zod';
import { RTI_CATEGORIES } from '@/lib/constants';
import { generateStructuredJSON } from './gemini';

export const categorizationOutputSchema = z.object({
  category: z.enum(RTI_CATEGORIES),
  keywords: z.array(z.string().trim().min(1)).min(1).max(10),
  summary: z.string().trim().min(10).max(600),
  confidenceScore: z.number().min(0).max(1),
  reason: z.string().trim().min(5).max(500),
});

export type CategorizationResult = z.infer<typeof categorizationOutputSchema>;

export async function categorizeRTI(params: {
  subject: string;
  question: string;
}): Promise<{ result: CategorizationResult; modelUsed: string }> {
  const prompt = `You are an expert Indian Right to Information (RTI) analyst.
Analyze the following RTI application and classify it into exactly ONE of the allowed categories:
${RTI_CATEGORIES.join(', ')}.

RTI Subject: ${params.subject}
RTI Question: ${params.question}

Return ONLY a valid JSON object with these exact keys:
{
  "category": "<one of the allowed categories>",
  "keywords": ["keyword1", "keyword2", "... up to 6 concise keywords"],
  "summary": "<concise 1-2 sentence summary of what the citizen is asking>",
  "confidenceScore": <number between 0 and 1>,
  "reason": "<brief explanation for choosing this category>"
}`;

  const { data, modelUsed } = await generateStructuredJSON({
    prompt,
    schema: categorizationOutputSchema,
  });

  return { result: data, modelUsed };
}
