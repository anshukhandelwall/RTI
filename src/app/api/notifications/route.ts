import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { Notification } from '@/models/Notification';
import { requireAuth } from '@/lib/auth';
import { isValidObjectId } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    await connectDB();

    const notifications = await Notification.find({ userId: auth.session.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const unreadCount = await Notification.countDocuments({
      userId: auth.session.userId,
      isRead: false,
    });

    return apiSuccess({ notifications, unreadCount });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => ({}));
    await connectDB();

    if (body.markAll) {
      await Notification.updateMany(
        { userId: auth.session.userId, isRead: false },
        { $set: { isRead: true } }
      );
      return apiSuccess({ message: 'All notifications marked as read.' });
    }

    if (!body.id || !isValidObjectId(body.id)) {
      return apiError('Valid notification ID or markAll flag is required.', 400);
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: body.id, userId: auth.session.userId },
      { $set: { isRead: true } },
      { new: true }
    ).lean();

    if (!updated) {
      return apiError('Notification not found.', 404);
    }

    return apiSuccess({ notification: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
