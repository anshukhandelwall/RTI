import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { Officer } from '@/models/Officer';
import { Department } from '@/models/Department';
import { RTIApplication } from '@/models/RTIApplication';
import { requireAuth, hashPassword } from '@/lib/auth';
import { officerCreateSchema, isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';
import { notifySuperAdmins } from '@/lib/notifications';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();

    const officers = await Officer.find()
      .populate('userId', 'name email mobile isActive lastLoginAt createdAt')
      .populate('departmentId', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    const workloadAgg = await RTIApplication.aggregate([
      { $match: { assignedOfficerId: { $ne: null } } },
      {
        $group: {
          _id: '$assignedOfficerId',
          totalAssigned: { $sum: 1 },
          completed: {
            $sum: {
              $cond: [{ $in: ['$status', ['RESPONDED', 'COMPLETED']] }, 1, 0],
            },
          },
          pending: {
            $sum: {
              $cond: [
                { $not: [{ $in: ['$status', ['RESPONDED', 'COMPLETED', 'REJECTED']] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const workloadMap = new Map(
      workloadAgg.map((w) => [
        w._id.toString(),
        {
          totalAssigned: w.totalAssigned as number,
          completed: w.completed as number,
          pending: w.pending as number,
        },
      ])
    );

    const enriched = officers.map((o) => ({
      ...o,
      workload: workloadMap.get(o._id.toString()) || {
        totalAssigned: 0,
        completed: 0,
        pending: 0,
      },
    }));

    return apiSuccess({ officers: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const parsed = officerCreateSchema.parse(body);

    if (!isValidObjectId(parsed.departmentId)) {
      return apiError('Invalid department ID.', 400);
    }

    await connectDB();

    const dept = await Department.findById(parsed.departmentId).lean();
    if (!dept) {
      return apiError('Department not found.', 404);
    }

    const existingUser = await User.findOne({ email: parsed.email }).lean();
    if (existingUser) {
      return apiError('A user with this email already exists.', 409);
    }

    const passwordHash = await hashPassword(parsed.password);
    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      role: 'OFFICER',
      mobile: parsed.mobile || undefined,
      isActive: true,
    });

    const officer = await Officer.create({
      userId: user._id,
      departmentId: dept._id,
      designation: parsed.designation,
      employeeCode: parsed.employeeCode || undefined,
      isAvailable: true,
    });

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: 'OFFICER_CREATE',
      resourceType: 'Officer',
      resourceId: officer._id.toString(),
      details: {
        email: user.email,
        departmentId: dept._id.toString(),
        designation: officer.designation,
      },
      request,
    });

    await notifySuperAdmins({
      title: 'New Officer Account Created',
      message: `Officer ${user.name} (${officer.designation}) was assigned to ${dept.name}.`,
      type: 'INFO',
    });

    return apiSuccess(
      {
        officer: {
          _id: officer._id,
          userId: {
            _id: user._id,
            name: user.name,
            email: user.email,
            isActive: user.isActive,
          },
          departmentId: { _id: dept._id, name: dept.name, code: dept.code },
          designation: officer.designation,
          employeeCode: officer.employeeCode,
          isAvailable: officer.isAvailable,
        },
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
