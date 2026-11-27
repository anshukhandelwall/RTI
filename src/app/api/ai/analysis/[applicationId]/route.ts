import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { AIAnalysis } from '@/models/AIAnalysis';
import { RTIResponse } from '@/models/RTIResponse';
import { Officer } from '@/models/Officer';
import { requireAuth } from '@/lib/auth';
import { isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ applicationId: string }> }
) {
  try {
    // Strictly Officer or Super Admin — citizens cannot view internal AI analysis or drafts
    const auth = await requireAuth(request, ['OFFICER', 'SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const { applicationId } = await context.params;
    if (!isValidObjectId(applicationId)) {
      return apiError('Invalid application ID.', 400);
    }

    await connectDB();

    const application = await RTIApplication.findById(applicationId).lean();
    if (!application) {
      return apiError('RTI application not found.', 404);
    }

    if (auth.session.role === 'OFFICER') {
      const officer = await Officer.findOne({ userId: auth.session.userId }).lean();
      if (
        !officer ||
        !application.assignedOfficerId ||
        application.assignedOfficerId.toString() !== officer._id.toString()
      ) {
        return apiError(
          'Forbidden. You can only view AI analysis for applications assigned to you.',
          403
        );
      }
    }

    const [analysis, response] = await Promise.all([
      AIAnalysis.findOne({ applicationId: application._id })
        .select('-embedding')
        .lean(),
      RTIResponse.findOne({ applicationId: application._id }).lean(),
    ]);

    return apiSuccess({
      analysis: analysis || null,
      similarApplications: analysis?.similarApplications || [],
      response: response || null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
