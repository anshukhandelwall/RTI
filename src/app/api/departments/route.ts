import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { Department } from '@/models/Department';
import { requireAuth } from '@/lib/auth';
import { departmentCreateSchema } from '@/lib/validators';
import { apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('includeInactive') === 'true';

    const filter = includeInactive ? {} : { isActive: true };
    const departments = await Department.find(filter)
      .sort({ name: 1 })
      .lean();

    const normalized = departments.map((d) => ({
      ...d,
      categories: Array.isArray(d.categories) ? d.categories : [],
      isActive: d.isActive ?? true,
    }));

    return apiSuccess({ departments: normalized });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const parsed = departmentCreateSchema.parse(body);

    await connectDB();

    const department = await Department.create({
      ...parsed,
      categories: parsed.categories ?? [],
    });

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: 'DEPARTMENT_CREATE',
      resourceType: 'Department',
      resourceId: department._id.toString(),
      details: { name: department.name, code: department.code },
      request,
    });

    return apiSuccess({ department }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
