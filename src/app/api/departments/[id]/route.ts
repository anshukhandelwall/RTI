import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { Department } from '@/models/Department';
import { RTIApplication } from '@/models/RTIApplication';
import { Officer } from '@/models/Officer';
import { requireAuth } from '@/lib/auth';
import { departmentUpdateSchema, isValidObjectId } from '@/lib/validators';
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
      return apiError('Invalid department ID format.', 400);
    }

    const body = await request.json();
    const parsed = departmentUpdateSchema.parse(body);

    const updatePayload: Record<string, unknown> = { ...parsed };
    if (parsed.headOfficerId === '') {
      updatePayload.headOfficerId = null;
    } else if (parsed.headOfficerId && !isValidObjectId(parsed.headOfficerId)) {
      return apiError('Invalid head officer ID.', 400);
    }

    await connectDB();
    const department = await Department.findByIdAndUpdate(
      id,
      { $set: updatePayload },
      { new: true, runValidators: true }
    ).lean();

    if (!department) {
      return apiError('Department not found.', 404);
    }

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: 'DEPARTMENT_UPDATE',
      resourceType: 'Department',
      resourceId: id,
      details: { updatedFields: Object.keys(parsed) },
      request,
    });

    return apiSuccess({
      department: {
        ...department,
        categories: Array.isArray(department.categories)
          ? department.categories
          : [],
        isActive: department.isActive ?? true,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return apiError('Invalid department ID format.', 400);
    }

    await connectDB();

    const [hasApps, hasOfficers] = await Promise.all([
      RTIApplication.exists({ departmentId: id }),
      Officer.exists({ departmentId: id }),
    ]);

    if (hasApps || hasOfficers) {
      return apiError(
        'Cannot delete department with existing RTI applications or assigned officers. Deactivate it instead.',
        409
      );
    }

    const department = await Department.findByIdAndDelete(id).lean();
    if (!department) {
      return apiError('Department not found.', 404);
    }

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: 'DEPARTMENT_DELETE',
      resourceType: 'Department',
      resourceId: id,
      details: { name: department.name, code: department.code },
      request,
    });

    return apiSuccess({ message: 'Department deleted successfully.' });
  } catch (err) {
    return handleApiError(err);
  }
}
