import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { Officer } from '@/models/Officer';
import { requireAuth } from '@/lib/auth';
import { isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { processRTIApplication } from '@/lib/ai/pipeline';
import { recordAuditLog } from '@/lib/audit';
import { checkRateLimit } from '@/lib/rate-limit';

const processSchema = z.object({
  applicationId: z.string().trim(),
  retry: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['OFFICER', 'SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const rate = await checkRateLimit({
      key: `ai_process:${auth.session.userId}`,
      limit: 20,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) return rate.response;

    const body = await request.json();
    const { applicationId, retry } = processSchema.parse(body);

    if (!isValidObjectId(applicationId)) {
      return apiError('Invalid application ID.', 400);
    }

    await connectDB();

    const app = await RTIApplication.findById(applicationId).lean();
    if (!app) {
      return apiError('RTI application not found.', 404);
    }

    if (auth.session.role === 'OFFICER') {
      const officer = await Officer.findOne({ userId: auth.session.userId }).lean();
      if (
        !officer ||
        !app.assignedOfficerId ||
        app.assignedOfficerId.toString() !== officer._id.toString()
      ) {
        return apiError(
          'Forbidden. You can only process applications assigned to you.',
          403
        );
      }
    }

    if (app.aiProcessingStatus === 'COMPLETED' && !retry) {
      return apiError(
        'This application has already been processed by AI. Pass retry=true to reprocess.',
        409
      );
    }

    const result = await processRTIApplication(applicationId, {
      forceRetry: Boolean(retry),
      actorId: auth.session.userId,
      actorRole: auth.session.role,
    });

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: retry ? 'AI_PROCESS_RETRY' : 'AI_PROCESS_TRIGGER',
      resourceType: 'RTIApplication',
      resourceId: applicationId,
      details: { skipped: result.skipped },
      request,
    });

    return apiSuccess({
      message: 'AI processing completed successfully.',
      application: result.application,
      analysis: result.analysis,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
