import { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import { AIAnalysis } from '@/models/AIAnalysis';
import { AuditLog } from '@/models/AuditLog';
import { requireAuth } from '@/lib/auth';
import { isEmailConfigured } from '@/lib/email';
import { apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();
    const mongoConnected = mongoose.connection.readyState === 1;

    const [aiFailureCount, recentAIErrors, recentEmailErrors, recentAudits] =
      await Promise.all([
        AIAnalysis.countDocuments({ processingStatus: 'FAILED' }),
        AIAnalysis.find({ processingStatus: 'FAILED' })
          .populate('applicationId', 'rtiNumber subject')
          .select('applicationId errorMessage retryCount updatedAt')
          .sort({ updatedAt: -1 })
          .limit(10)
          .lean(),
        AuditLog.find({ action: 'EMAIL_DELIVERY_FAILED' })
          .select('action details createdAt')
          .sort({ createdAt: -1 })
          .limit(10)
          .lean(),
        AuditLog.find()
          .populate('actorId', 'name email')
          .select('action actorRole resourceType createdAt')
          .sort({ createdAt: -1 })
          .limit(15)
          .lean(),
      ]);

    return apiSuccess({
      health: {
        mongodb: mongoConnected ? 'CONNECTED' : 'DISCONNECTED',
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        emailConfigured: isEmailConfigured(),
        aiFailureCount,
      },
      recentAIErrors: recentAIErrors.map((e) => ({
        id: e._id.toString(),
        rtiNumber:
          (e.applicationId as { rtiNumber?: string } | undefined)?.rtiNumber ||
          'N/A',
        errorMessage: e.errorMessage || 'Unknown error',
        retryCount: e.retryCount,
        updatedAt: e.updatedAt,
      })),
      recentEmailErrors,
      recentAudits,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
