import mongoose from 'mongoose';
import { AIAnalysis, type VectorSearchMode } from '@/models/AIAnalysis';
import { RTIResponse } from '@/models/RTIResponse';
import { RTIApplication } from '@/models/RTIApplication';
import { generateEmbedding } from './gemini';

export interface SimilarRTIMatch {
  applicationId: string;
  rtiNumber: string;
  subject: string;
  responseSummary: string;
  departmentName?: string;
  similarityScore: number;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, dot / denom));
}

export async function findSimilarRTIs(params: {
  applicationId: string;
  questionText: string;
  limit?: number;
}): Promise<{
  embedding: number[];
  embeddingModel: string;
  searchMode: VectorSearchMode;
  similarApplications: SimilarRTIMatch[];
}> {
  const limit = params.limit ?? 5;
  const { embedding, embeddingModel } = await generateEmbedding(
    params.questionText
  );

  const currentObjectId = new mongoose.Types.ObjectId(params.applicationId);
  const atlasIndexName = process.env.MONGODB_ATLAS_VECTOR_INDEX?.trim();

  // Attempt MongoDB Atlas Vector Search only when explicitly configured
  if (atlasIndexName) {
    try {
      const pipeline = [
        {
          $vectorSearch: {
            index: atlasIndexName,
            path: 'embedding',
            queryVector: embedding,
            numCandidates: 50,
            limit: limit + 1,
          },
        },
        {
          $match: {
            applicationId: { $ne: currentObjectId },
            processingStatus: 'COMPLETED',
          },
        },
        { $limit: limit },
        {
          $project: {
            applicationId: 1,
            suggestedDepartmentName: 1,
            summary: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ];

      const atlasResults = await AIAnalysis.aggregate(pipeline);
      const hydrated = await hydrateMatches(
        atlasResults.map((r) => ({
          applicationId: r.applicationId as mongoose.Types.ObjectId,
          similarityScore: Number(r.score ?? 0),
          summaryFallback: r.summary as string | undefined,
          departmentFallback: r.suggestedDepartmentName as string | undefined,
        }))
      );

      return {
        embedding,
        embeddingModel,
        searchMode: 'ATLAS_VECTOR_SEARCH',
        similarApplications: hydrated,
      };
    } catch (err) {
      console.warn(
        'Atlas Vector Search unavailable, falling back to local cosine similarity:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // Local development fallback: cosine similarity over stored embeddings
  const candidates = await AIAnalysis.find({
    applicationId: { $ne: currentObjectId },
    processingStatus: 'COMPLETED',
    embedding: { $exists: true, $not: { $size: 0 } },
  })
    .select('applicationId embedding summary suggestedDepartmentName')
    .lean();

  const scored = candidates
    .map((c) => ({
      applicationId: c.applicationId,
      similarityScore: cosineSimilarity(embedding, c.embedding),
      summaryFallback: c.summary,
      departmentFallback: c.suggestedDepartmentName,
    }))
    .filter((item) => item.similarityScore > 0.2)
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, limit);

  const hydrated = await hydrateMatches(scored);

  return {
    embedding,
    embeddingModel,
    searchMode: 'LOCAL_COSINE_FALLBACK',
    similarApplications: hydrated,
  };
}

async function hydrateMatches(
  items: Array<{
    applicationId: mongoose.Types.ObjectId;
    similarityScore: number;
    summaryFallback?: string;
    departmentFallback?: string;
  }>
): Promise<SimilarRTIMatch[]> {
  if (items.length === 0) return [];

  const appIds = items.map((i) => i.applicationId);

  const [apps, responses] = await Promise.all([
    RTIApplication.find({ _id: { $in: appIds } })
      .populate('departmentId', 'name')
      .select('rtiNumber subject departmentId')
      .lean(),
    RTIResponse.find({
      applicationId: { $in: appIds },
      status: { $in: ['APPROVED', 'SENT', 'DRAFT', 'EDITED'] },
    })
      .select('applicationId finalResponse aiDraft')
      .lean(),
  ]);

  const appMap = new Map(apps.map((a) => [a._id.toString(), a]));
  const respMap = new Map(responses.map((r) => [r.applicationId.toString(), r]));

  const matches: SimilarRTIMatch[] = [];
  for (const item of items) {
    const idStr = item.applicationId.toString();
    const app = appMap.get(idStr);
    if (!app) continue;

    const resp = respMap.get(idStr);
    const rawResp = resp?.finalResponse || resp?.aiDraft || item.summaryFallback || '';
    const responseSummary =
      rawResp.length > 260 ? `${rawResp.slice(0, 257)}...` : rawResp || 'No response recorded yet.';

    const dept = app.departmentId as { name?: string } | undefined;

    matches.push({
      applicationId: idStr,
      rtiNumber: app.rtiNumber,
      subject: app.subject,
      responseSummary,
      departmentName: dept?.name || item.departmentFallback,
      similarityScore: Math.round(item.similarityScore * 1000) / 1000,
    });
  }

  return matches;
}
