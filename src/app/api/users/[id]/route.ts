import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { requireAuth } from '@/lib/auth';
import {
  isValidObjectId,
  selfProfileUpdateSchema,
  adminUserUpdateSchema,
} from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return apiError('Invalid user ID format.', 400);
    }

    const isSelf = auth.session.userId === id;
    const isAdmin = auth.session.role === 'SUPER_ADMIN';

    if (!isSelf && !isAdmin) {
      return apiError('Forbidden. You can only view your own profile.', 403);
    }

    await connectDB();
    const user = await User.findById(id).lean();
    if (!user) {
      return apiError('User not found.', 404);
    }

    return apiSuccess({ user });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return apiError('Invalid user ID format.', 400);
    }

    const isSelf = auth.session.userId === id;
    const isAdmin = auth.session.role === 'SUPER_ADMIN';

    if (!isSelf && !isAdmin) {
      return apiError('Forbidden. You can only update your own profile.', 403);
    }

    const body = await request.json();

    // Prevent non-admins from escalating roles or modifying isActive
    if (!isAdmin && ('role' in body || 'isActive' in body)) {
      return apiError(
        'Forbidden. You cannot change your own role or account status.',
        403
      );
    }

    const parsed = isAdmin
      ? adminUserUpdateSchema.parse(body)
      : selfProfileUpdateSchema.parse(body);

    await connectDB();
    const updatedUser = await User.findByIdAndUpdate(
      id,
      { $set: parsed },
      { new: true, runValidators: true }
    ).lean();

    if (!updatedUser) {
      return apiError('User not found.', 404);
    }

    await recordAuditLog({
      actorId: auth.session.userId,
      actorRole: auth.session.role,
      action: isAdmin ? 'ADMIN_USER_UPDATE' : 'USER_PROFILE_UPDATE',
      resourceType: 'User',
      resourceId: id,
      details: { updatedFields: Object.keys(parsed) },
      request,
    });

    return apiSuccess({ user: updatedUser });
  } catch (err) {
    return handleApiError(err);
  }
}
