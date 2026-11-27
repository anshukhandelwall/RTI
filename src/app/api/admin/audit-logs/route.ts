import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { AuditLog } from '@/models/AuditLog';
import { requireAuth } from '@/lib/auth';
import { apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request, ['SUPER_ADMIN']);
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const resourceType = searchParams.get('resourceType')?.trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(searchParams.get('limit') || '25', 10) || 25)
    );

    const filter: Record<string, unknown> = {};
    if (resourceType && resourceType !== 'ALL') {
      filter.resourceType = resourceType;
    }
    if (search) {
      filter.$or = [
        { action: { $regex: search, $options: 'i' } },
        { resourceId: { $regex: search, $options: 'i' } },
        { actorRole: { $regex: search, $options: 'i' } },
      ];
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actorId', 'name email role')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return apiSuccess({
      logs,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
