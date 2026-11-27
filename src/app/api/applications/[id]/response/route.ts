import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { RTIResponse } from '@/models/RTIResponse';
import { Officer } from '@/models/Officer';
import { requireAuth } from '@/lib/auth';
import { isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return apiError('Invalid application ID.', 400);
    }

    await connectDB();

    const application = await RTIApplication.findById(id)
      .populate('departmentId', 'name code')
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

    const responseDoc = await RTIResponse.findOne({
      applicationId: application._id,
      status: 'SENT',
    })
      .populate('reviewedByOfficerId', 'designation')
      .lean();

    if (!responseDoc || !responseDoc.finalResponse) {
      return apiError('No official response has been dispatched yet.', 404);
    }

    const department = application.departmentId as
      | { name?: string; code?: string }
      | undefined;
    const officer = responseDoc.reviewedByOfficerId as
      | { designation?: string }
      | undefined;

    const officialPayload = {
      rtiNumber: application.rtiNumber,
      subject: application.subject,
      departmentName: department?.name || 'Government Department',
      officerDesignation:
        officer?.designation || 'Public Information Officer (PIO)',
      officialResponse: responseDoc.finalResponse,
      sentAt: responseDoc.sentAt,
      status: application.status,
    };

    const { searchParams } = new URL(request.url);
    if (searchParams.get('download') === '1') {
      const documentText = [
        'OFFICIAL RTI RESPONSE (DEMONSTRATION PORTAL)',
        '============================================',
        `RTI Number: ${officialPayload.rtiNumber}`,
        `Subject: ${officialPayload.subject}`,
        `Department: ${officialPayload.departmentName}`,
        `Responding Officer: ${officialPayload.officerDesignation}`,
        `Response Date: ${officialPayload.sentAt ? new Date(officialPayload.sentAt).toISOString() : 'N/A'}`,
        '',
        'RESPONSE:',
        officialPayload.officialResponse,
        '',
      ].join('\n');

      return new NextResponse(documentText, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Content-Disposition': `attachment; filename="${officialPayload.rtiNumber}-Official-Response.txt"`,
        },
      });
    }

    return apiSuccess({ response: officialPayload });
  } catch (err) {
    return handleApiError(err);
  }
}
