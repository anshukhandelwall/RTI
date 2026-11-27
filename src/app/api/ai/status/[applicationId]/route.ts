import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { Officer } from '@/models/Officer';
import { requireAuth } from '@/lib/auth';
import { isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ applicationId: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { applicationId } = await context.params;
    if (!isValidObjectId(applicationId)) {
      return apiError('Invalid application ID.', 400);
    }

    await connectDB();

    const application = await RTIApplication.findById(applicationId)
      .populate('departmentId', 'name code')
      .select('rtiNumber citizenId assignedOfficerId status aiProcessingStatus category departmentId')
      .lean();

    if (!application) {
      return apiError('RTI application not found.', 404);
    }

    if (auth.session.role === 'CITIZEN') {
      if (application.citizenId.toString() !== auth.session.userId) {
        return apiError('Forbidden.', 403);
      }
    } else if (auth.session.role === 'OFFICER') {
      const officer = await Officer.findOne({ userId: auth.session.userId }).lean();
      if (
        !officer ||
        !application.assignedOfficerId ||
        application.assignedOfficerId.toString() !== officer._id.toString()
      ) {
        return apiError('Forbidden.', 403);
      }
    }

    return apiSuccess({
      rtiNumber: application.rtiNumber,
      status: application.status,
      aiProcessingStatus: application.aiProcessingStatus,
      category: application.category,
      department: application.departmentId || null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
