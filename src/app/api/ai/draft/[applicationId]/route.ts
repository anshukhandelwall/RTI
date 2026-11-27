import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { AIAnalysis } from '@/models/AIAnalysis';
import { RTIResponse } from '@/models/RTIResponse';
import { Officer } from '@/models/Officer';
import { requireAuth } from '@/lib/auth';
import { isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { generateRTIDraft } from '@/lib/ai/draft';
import { recordAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { checkRateLimit } from '@/lib/rate-limit';
import { sendOfficialResponseEmail } from '@/lib/email';

const draftActionSchema = z.object({
  action: z.enum(['REGENERATE', 'EDIT', 'APPROVE', 'REJECT', 'SEND_RESPONSE']),
  draftText: z.string().trim().optional(),
  reviewNotes: z.string().trim().max(2000).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ applicationId: string }> }
) {
  try {
    const auth = await requireAuth(request, ['OFFICER', 'SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const rate = await checkRateLimit({
      key: `ai_draft:${auth.session.userId}`,
      limit: 30,
      windowMs: 10 * 60 * 1000,
    });
    if (!rate.allowed) return rate.response;

    const { applicationId } = await context.params;
    if (!isValidObjectId(applicationId)) {
      return apiError('Invalid application ID.', 400);
    }

    const body = await request.json();
    const parsed = draftActionSchema.parse(body);

    await connectDB();

    const application = await RTIApplication.findById(applicationId);
    if (!application) {
      return apiError('RTI application not found.', 404);
    }

    let officerId = undefined;
    if (auth.session.role === 'OFFICER') {
      const officer = await Officer.findOne({ userId: auth.session.userId }).lean();
      if (
        !officer ||
        !application.assignedOfficerId ||
        application.assignedOfficerId.toString() !== officer._id.toString()
      ) {
        return apiError(
          'Forbidden. This application is not assigned to you.',
          403
        );
      }
      officerId = officer._id;
    }

    if (parsed.action === 'REGENERATE') {
      const analysis = await AIAnalysis.findOne({
        applicationId: application._id,
      }).lean();

      const { draft } = await generateRTIDraft({
        rtiNumber: application.rtiNumber,
        subject: application.subject,
        question: application.question,
        summary: analysis?.summary || application.subject,
        departmentName:
          analysis?.suggestedDepartmentName || 'Assigned Government Department',
        similarApplications: (analysis?.similarApplications || []).map((s) => ({
          applicationId: s.applicationId.toString(),
          rtiNumber: s.rtiNumber,
          subject: s.subject,
          responseSummary: s.responseSummary,
          departmentName: s.departmentName,
          similarityScore: s.similarityScore,
        })),
        attachmentNames: application.attachments.map((a) => a.fileName),
      });

      const responseDoc = await RTIResponse.findOneAndUpdate(
        { applicationId: application._id },
        {
          $set: {
            aiDraft: draft,
            status: 'DRAFT',
          },
        },
        { upsert: true, new: true }
      ).lean();

      await recordAuditLog({
        actorId: auth.session.userId,
        actorRole: auth.session.role,
        action: 'AI_DRAFT_REGENERATE',
        resourceType: 'RTIResponse',
        resourceId: responseDoc?._id.toString(),
        details: { applicationId },
        request,
      });

      return apiSuccess({ response: responseDoc, application });
    }

    const responseDoc = await RTIResponse.findOne({
      applicationId: application._id,
    });
    if (!responseDoc) {
      return apiError('No AI draft exists yet for this application.', 404);
    }

    if (parsed.action === 'EDIT') {
      if (!parsed.draftText || parsed.draftText.length < 10) {
        return apiError(
          'Edited response must be at least 10 characters.',
          400
        );
      }
      if (responseDoc.status === 'SENT') {
        return apiError('Cannot edit an already sent official response.', 409);
      }
      responseDoc.finalResponse = parsed.draftText;
      responseDoc.status = 'EDITED';
      responseDoc.reviewedByOfficerId = officerId;
      responseDoc.reviewedByUserId = auth.session.userId as unknown as typeof responseDoc.reviewedByUserId;
      if (parsed.reviewNotes !== undefined) {
        responseDoc.reviewNotes = parsed.reviewNotes;
      }
      await responseDoc.save();
    } else if (parsed.action === 'APPROVE') {
      if (responseDoc.status === 'APPROVED' || responseDoc.status === 'SENT') {
        return apiError(
          'This response has already been approved.',
          409
        );
      }

      const finalContent =
        parsed.draftText || responseDoc.finalResponse || responseDoc.aiDraft;
      if (!finalContent || finalContent.trim().length < 10) {
        return apiError(
          'A valid response of at least 10 characters is required for approval.',
          400
        );
      }

      responseDoc.finalResponse = finalContent.trim();
      responseDoc.status = 'APPROVED';
      responseDoc.approvedAt = new Date();
      responseDoc.reviewedByOfficerId = officerId;
      responseDoc.reviewedByUserId = auth.session.userId as unknown as typeof responseDoc.reviewedByUserId;
      if (parsed.reviewNotes) responseDoc.reviewNotes = parsed.reviewNotes;
      await responseDoc.save();

      application.status = 'APPROVED';
      application.statusHistory.push({
        status: 'APPROVED',
        changedBy: auth.session.userId as unknown as typeof application.citizenId,
        changedByRole: auth.session.role,
        note: 'Draft response approved by authorized officer',
        changedAt: new Date(),
      });
      await application.save();
    } else if (parsed.action === 'REJECT') {
      if (responseDoc.status === 'SENT') {
        return apiError('Cannot reject an already sent official response.', 409);
      }
      if (!parsed.reviewNotes || parsed.reviewNotes.trim().length < 5) {
        return apiError(
          'A rejection reason (minimum 5 characters) is required.',
          400
        );
      }

      responseDoc.status = 'REJECTED';
      responseDoc.reviewedByOfficerId = officerId;
      responseDoc.reviewedByUserId = auth.session.userId as unknown as typeof responseDoc.reviewedByUserId;
      responseDoc.reviewNotes = parsed.reviewNotes.trim();
      await responseDoc.save();

      application.status = 'UNDER_REVIEW';
      application.statusHistory.push({
        status: 'UNDER_REVIEW',
        changedBy: auth.session.userId as unknown as typeof application.citizenId,
        changedByRole: auth.session.role,
        note: `Draft rejected by officer: ${responseDoc.reviewNotes}`,
        changedAt: new Date(),
      });
      await application.save();
    } else if (parsed.action === 'SEND_RESPONSE') {
      if (responseDoc.status === 'SENT') {
        return apiError(
          'Official response has already been sent for this application.',
          409
        );
      }
      if (responseDoc.status !== 'APPROVED') {
        return apiError(
          'Draft must be explicitly approved by an officer before sending.',
          400
        );
      }

      responseDoc.status = 'SENT';
      responseDoc.sentAt = new Date();
      await responseDoc.save();

      application.status = 'RESPONDED';
      application.completedAt = new Date();
      application.statusHistory.push({
        status: 'RESPONDED',
        changedBy: auth.session.userId as unknown as typeof application.citizenId,
        changedByRole: auth.session.role,
        note: 'Official response approved and dispatched to citizen',
        changedAt: new Date(),
      });
      await application.save();

      await createNotification({
        userId: application.citizenId,
        title: `Official RTI Response Received (${application.rtiNumber})`,
        message: `Your RTI application "${application.subject}" has received an official officer-approved response.`,
        type: 'SUCCESS',
        relatedApplicationId: application._id,
      });

      void sendOfficialResponseEmail(
        application.email,
        application.applicantName,
        application.rtiNumber
      );
    }

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: `AI_DRAFT_${parsed.action}`,
      resourceType: 'RTIResponse',
      resourceId: responseDoc._id.toString(),
      details: { applicationId, status: responseDoc.status },
      request,
    });

    return apiSuccess({ response: responseDoc, application });
  } catch (err) {
    return handleApiError(err);
  }
}
