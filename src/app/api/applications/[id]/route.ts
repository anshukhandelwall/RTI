import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { RTIResponse } from '@/models/RTIResponse';
import { Officer } from '@/models/Officer';
import { Department } from '@/models/Department';
import { requireAuth } from '@/lib/auth';
import { applicationUpdateSchema, isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return apiError('Invalid application ID format.', 400);
    }

    await connectDB();

    const application = await RTIApplication.findById(id)
      .populate('departmentId', 'name code contactEmail')
      .populate({
        path: 'assignedOfficerId',
        populate: { path: 'userId', select: 'name email' },
      })
      .lean();

    if (!application) {
      return apiError('RTI application not found.', 404);
    }

    if (auth.session.role === 'CITIZEN') {
      if (application.citizenId.toString() !== auth.session.userId) {
        return apiError(
          'Forbidden. You are not authorized to view this application.',
          403
        );
      }
    } else if (auth.session.role === 'OFFICER') {
      const officer = await Officer.findOne({ userId: auth.session.userId }).lean();
      if (
        !officer ||
        !application.assignedOfficerId ||
        application.assignedOfficerId._id.toString() !== officer._id.toString()
      ) {
        return apiError(
          'Forbidden. This application is not assigned to you.',
          403
        );
      }
    }

    return apiSuccess({ application });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request, ['OFFICER', 'SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return apiError('Invalid application ID format.', 400);
    }

    const body = await request.json();
    const parsed = applicationUpdateSchema.parse(body);

    await connectDB();

    const application = await RTIApplication.findById(id);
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
          'Forbidden. You can only update applications assigned to you.',
          403
        );
      }
      if (parsed.assignedOfficerId) {
        return apiError(
          'Forbidden. Only Super Admins can assign applications to officers.',
          403
        );
      }
    }

    if (parsed.departmentId) {
      if (!isValidObjectId(parsed.departmentId)) {
        return apiError('Invalid department ID.', 400);
      }
      const deptExists = await Department.exists({ _id: parsed.departmentId });
      if (!deptExists) {
        return apiError('Department not found.', 404);
      }
      application.departmentId = parsed.departmentId as unknown as typeof application.departmentId;
    }

    let newlyAssignedOfficerUserId: string | null = null;

    if (parsed.assignedOfficerId) {
      if (!isValidObjectId(parsed.assignedOfficerId)) {
        return apiError('Invalid officer ID.', 400);
      }
      const officerDoc = await Officer.findById(parsed.assignedOfficerId).lean();
      if (!officerDoc) {
        return apiError('Officer not found.', 404);
      }
      application.assignedOfficerId = parsed.assignedOfficerId as unknown as typeof application.assignedOfficerId;
      newlyAssignedOfficerUserId = officerDoc.userId.toString();

      await Officer.findByIdAndUpdate(officerDoc._id, {
        $inc: { assignedCount: 1 },
      });

      if (!parsed.status && application.status === 'SUBMITTED') {
        application.status = 'ASSIGNED';
        application.statusHistory.push({
          status: 'ASSIGNED',
          changedBy: auth.session.userId as unknown as typeof application.citizenId,
          changedByRole: auth.session.role,
          note: parsed.note || 'Assigned to officer by administrator',
          changedAt: new Date(),
        });
      }
    }

    if (parsed.category) application.category = parsed.category;
    if (parsed.priority) application.priority = parsed.priority;

    let statusChangedTo: string | null = null;

    if (parsed.status && parsed.status !== application.status) {
      // Prevent jumping to RESPONDED or COMPLETED without a SENT response
      if (parsed.status === 'RESPONDED' || parsed.status === 'COMPLETED') {
        const sentResp = await RTIResponse.exists({
          applicationId: application._id,
          status: 'SENT',
        });
        if (!sentResp) {
          return apiError(
            'Cannot mark application as RESPONDED or COMPLETED before an official approved response is sent.',
            400
          );
        }
      }

      application.status = parsed.status;
      statusChangedTo = parsed.status;
      if (parsed.status === 'COMPLETED') {
        application.completedAt = new Date();
      }
      application.statusHistory.push({
        status: parsed.status,
        changedBy: auth.session.userId as unknown as typeof application.citizenId,
        changedByRole: auth.session.role,
        note: parsed.note,
        changedAt: new Date(),
      });
    }

    await application.save();

    // Notifications
    if (newlyAssignedOfficerUserId) {
      await Promise.all([
        createNotification({
          userId: newlyAssignedOfficerUserId,
          title: `New RTI Assigned (${application.rtiNumber})`,
          message: `You have been assigned RTI "${application.subject}" for review.`,
          type: 'INFO',
          relatedApplicationId: application._id,
        }),
        createNotification({
          userId: application.citizenId,
          title: `RTI Assigned to Officer (${application.rtiNumber})`,
          message: `Your RTI application "${application.subject}" has been assigned to a Public Information Officer.`,
          type: 'INFO',
          relatedApplicationId: application._id,
        }),
      ]);
    }

    if (statusChangedTo) {
      const isInfoReq = statusChangedTo === 'ADDITIONAL_INFORMATION_REQUIRED';
      await createNotification({
        userId: application.citizenId,
        title: `RTI Status Updated: ${statusChangedTo.replace(/_/g, ' ')} (${application.rtiNumber})`,
        message: isInfoReq
          ? `Additional information was requested for your RTI "${application.subject}". ${parsed.note || ''}`
          : `Your RTI application "${application.subject}" is now ${statusChangedTo.replace(/_/g, ' ')}.`,
        type: isInfoReq ? 'WARNING' : 'INFO',
        relatedApplicationId: application._id,
      });
    }

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: 'APPLICATION_UPDATE',
      resourceType: 'RTIApplication',
      resourceId: id,
      details: {
        status: application.status,
        assignedOfficerId: parsed.assignedOfficerId,
      },
      request,
    });

    return apiSuccess({ application });
  } catch (err) {
    return handleApiError(err);
  }
}
