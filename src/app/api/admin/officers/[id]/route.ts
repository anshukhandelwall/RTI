import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { Officer } from '@/models/Officer';
import { User } from '@/models/User';
import { Department } from '@/models/Department';
import { requireAuth } from '@/lib/auth';
import { officerUpdateSchema, isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return apiError('Invalid officer ID.', 400);
    }

    const body = await request.json();
    const parsed = officerUpdateSchema.parse(body);

    await connectDB();

    const officer = await Officer.findById(id);
    if (!officer) {
      return apiError('Officer not found.', 404);
    }

    if (parsed.departmentId) {
      if (!isValidObjectId(parsed.departmentId)) {
        return apiError('Invalid department ID.', 400);
      }
      const deptExists = await Department.exists({ _id: parsed.departmentId });
      if (!deptExists) {
        return apiError('Department not found.', 404);
      }
      officer.departmentId = parsed.departmentId as unknown as typeof officer.departmentId;
    }

    if (parsed.designation) officer.designation = parsed.designation;
    if (parsed.employeeCode !== undefined) {
      officer.employeeCode = parsed.employeeCode || undefined;
    }
    if (typeof parsed.isAvailable === 'boolean') {
      officer.isAvailable = parsed.isAvailable;
    }

    await officer.save();

    const userUpdate: Record<string, unknown> = {};
    if (parsed.name) userUpdate.name = parsed.name;
    if (parsed.mobile !== undefined) {
      userUpdate.mobile = parsed.mobile || undefined;
    }
    if (parsed.email) {
      const conflict = await User.findOne({
        email: parsed.email,
        _id: { $ne: officer.userId },
      }).lean();
      if (conflict) {
        return apiError('Another account with this email already exists.', 409);
      }
      userUpdate.email = parsed.email;
    }
    if (typeof parsed.isActive === 'boolean') {
      userUpdate.isActive = parsed.isActive;
    }

    if (Object.keys(userUpdate).length > 0) {
      await User.findByIdAndUpdate(officer.userId, {
        $set: userUpdate,
      });
    }

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: 'OFFICER_UPDATE',
      resourceType: 'Officer',
      resourceId: id,
      details: { updatedFields: Object.keys(parsed) },
      request,
    });

    const updated = await Officer.findById(id)
      .populate('userId', 'name email mobile isActive')
      .populate('departmentId', 'name code')
      .lean();

    return apiSuccess({ officer: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
