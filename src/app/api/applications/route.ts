import { randomUUID } from 'crypto';
import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { RTIApplication } from '@/models/RTIApplication';
import { Officer } from '@/models/Officer';
import { Department } from '@/models/Department';
import { Notification } from '@/models/Notification';
import { AIAnalysis } from '@/models/AIAnalysis';
import { notifySuperAdmins } from '@/lib/notifications';
import { sendRTISubmissionEmail } from '@/lib/email';
import { requireAuth } from '@/lib/auth';
import { applicationCreateSchema, isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';
import { processRTIApplication } from '@/lib/ai/pipeline';

async function generateRTINumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `RTI-${year}-`;

  for (let attempt = 0; attempt < 10; attempt++) {
    const token = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
    const candidate = `${prefix}${token}`;

    const exists = await RTIApplication.exists({
      rtiNumber: candidate,
    });

    if (!exists) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique RTI number. Please retry.');
}

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status')?.trim();
    const category = searchParams.get('category')?.trim();
    const priority = searchParams.get('priority')?.trim();
    const search = searchParams.get('search')?.trim();
    const sortParam = searchParams.get('sort') === 'oldest' ? 1 : -1;
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10)
    );

    const baseScope: Record<string, unknown> = {};

    if (auth.session.role === 'CITIZEN') {
      baseScope.citizenId = auth.session.userId;
    } else if (auth.session.role === 'OFFICER') {
      const officer = await Officer.findOne({ userId: auth.session.userId }).lean();
      if (!officer) {
        return apiSuccess({
          applications: [],
          pagination: { total: 0, page, limit, totalPages: 1 },
          stats: { total: 0, pending: 0, underReview: 0, completed: 0 },
        });
      }
      baseScope.assignedOfficerId = officer._id;
    }

    const filter: Record<string, unknown> = { ...baseScope };
    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (category && category !== 'ALL') {
      filter.category = category;
    }
    if (priority && priority !== 'ALL') {
      filter.priority = priority;
    }
    if (search) {
      filter.$or = [
        { rtiNumber: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
        { applicantName: { $regex: search, $options: 'i' } },
      ];
    }

    const [applications, total, totalAll, pendingCount, underReviewCount, completedCount] =
      await Promise.all([
        RTIApplication.find(filter)
          .populate('departmentId', 'name code')
          .populate({
            path: 'assignedOfficerId',
            populate: { path: 'userId', select: 'name email' },
          })
          .sort({ createdAt: sortParam })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        RTIApplication.countDocuments(filter),
        RTIApplication.countDocuments(baseScope),
        RTIApplication.countDocuments({
          ...baseScope,
          status: { $in: ['SUBMITTED', 'AI_PROCESSING', 'ASSIGNED'] },
        }),
        RTIApplication.countDocuments({
          ...baseScope,
          status: {
            $in: [
              'UNDER_REVIEW',
              'DRAFT_GENERATED',
              'APPROVED',
              'ADDITIONAL_INFORMATION_REQUIRED',
            ],
          },
        }),
        RTIApplication.countDocuments({
          ...baseScope,
          status: { $in: ['RESPONDED', 'COMPLETED'] },
        }),
      ]);

    let enrichedApplications: Array<Record<string, unknown>> = applications as unknown as Array<Record<string, unknown>>;
    if (auth.session.role !== 'CITIZEN' && applications.length > 0) {
      const appIds = applications.map((a) => a._id);
      const analyses = await AIAnalysis.find({ applicationId: { $in: appIds } })
        .select('applicationId suggestedDepartmentName')
        .lean();
      const deptMap = new Map(
        analyses.map((a) => [a.applicationId.toString(), a.suggestedDepartmentName])
      );
      enrichedApplications = applications.map((a) => ({
        ...a,
        aiSuggestedDepartment: deptMap.get(a._id.toString()) || null,
      }));
    }

    return apiSuccess({
      applications: enrichedApplications,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      stats: {
        total: totalAll,
        pending: pendingCount,
        underReview: underReviewCount,
        completed: completedCount,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['CITIZEN', 'SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const parsed = applicationCreateSchema.parse(body);

    await connectDB();

    let departmentId = undefined;
    if (parsed.departmentId) {
      if (!isValidObjectId(parsed.departmentId)) {
        return apiError('Invalid department ID.', 400);
      }
      const dept = await Department.findById(parsed.departmentId).lean();
      if (!dept) {
        return apiError('Selected department not found.', 404);
      }
      departmentId = dept._id;
    }

    let application = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const rtiNumber = await generateRTINumber();
      try {
        application = await RTIApplication.create({
          rtiNumber,
          citizenId: auth.session.userId,
          applicantName: parsed.applicantName,
          email: parsed.email,
          mobile: parsed.mobile,
          address: parsed.address,
          state: parsed.state,
          district: parsed.district,
          pinCode: parsed.pinCode,
          departmentId,
          subject: parsed.subject,
          question: parsed.question,
          category: parsed.category ?? 'Other',
          priority: parsed.priority ?? 'MEDIUM',
          status: 'SUBMITTED',
          attachments: (parsed.attachments ?? []).map((att) => ({
            ...att,
            uploadedAt: new Date(),
          })),
          statusHistory: [
            {
              status: 'SUBMITTED',
              changedBy: auth.session.userId,
              changedByRole: auth.session.role,
              note: 'Application submitted online by citizen',
              changedAt: new Date(),
            },
          ],
        });
        break;
      } catch (createErr) {
        const isRtiNumberDup =
          typeof createErr === 'object' &&
          createErr !== null &&
          'code' in createErr &&
          (createErr as { code?: number; keyPattern?: Record<string, unknown> }).code === 11000 &&
          Boolean((createErr as { keyPattern?: Record<string, unknown> }).keyPattern?.rtiNumber);

        if (isRtiNumberDup && attempt < 4) {
          continue;
        }
        throw createErr;
      }
    }

    if (!application) {
      return apiError('Failed to create RTI application. Please try again.', 500);
    }

    await Notification.create({
      userId: auth.session.userId,
      title: `RTI Application Submitted (${application.rtiNumber})`,
      message: `Your RTI application "${application.subject}" has been received with tracking number ${application.rtiNumber}.`,
      type: 'SUCCESS',
      relatedApplicationId: application._id,
      isRead: false,
    });

    await notifySuperAdmins({
      title: `New RTI Submitted (${application.rtiNumber})`,
      message: `${application.applicantName} submitted "${application.subject}" (${application.priority} priority).`,
      type:
        application.priority === 'URGENT' || application.priority === 'HIGH'
          ? 'WARNING'
          : 'INFO',
      relatedApplicationId: application._id,
    });

    void sendRTISubmissionEmail(
      application.email,
      application.applicantName,
      application.rtiNumber,
      application.subject
    );

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: 'APPLICATION_CREATE',
      resourceType: 'RTIApplication',
      resourceId: application._id.toString(),
      details: { rtiNumber: application.rtiNumber },
      request,
    });

    // Trigger AI processing safely without ever losing the citizen's application
    try {
      const processed = await processRTIApplication(application._id.toString(), {
        actorId: auth.session.userId,
        actorRole: auth.session.role,
      });
      return apiSuccess({ application: processed.application }, 201);
    } catch (aiErr) {
      console.error('AI processing failed during submission:', aiErr);
      const latest = await RTIApplication.findById(application._id).lean();
      return apiSuccess({ application: latest || application }, 201);
    }
  } catch (err) {
    return handleApiError(err);
  }
}
