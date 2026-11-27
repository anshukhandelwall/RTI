import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { requireAuth } from '@/lib/auth';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const rtiNumber = searchParams.get('rtiNumber')?.trim().toUpperCase();

    if (!rtiNumber) {
      return apiError('Please provide an RTI application number.', 400);
    }

    await connectDB();

    const application = await RTIApplication.findOne({ rtiNumber })
      .populate('departmentId', 'name code')
      .lean();

    if (!application) {
      return apiError('No RTI application found with that number.', 404);
    }

    // Never expose private application details to unauthorized citizens
    if (
      auth.session.role === 'CITIZEN' &&
      application.citizenId.toString() !== auth.session.userId
    ) {
      return apiError(
        'Forbidden. You can only track your own RTI applications.',
        403
      );
    }

    return apiSuccess({ application });
  } catch (err) {
    return handleApiError(err);
  }
}
