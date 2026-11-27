import mongoose from 'mongoose';
import { Notification, type NotificationType } from '@/models/Notification';
import { User } from '@/models/User';

interface CreateNotificationParams {
  userId: string | mongoose.Types.ObjectId;
  title: string;
  message: string;
  type?: NotificationType;
  relatedApplicationId?: string | mongoose.Types.ObjectId;
}

/**
 * Creates a MongoDB notification while avoiding duplicate unread notifications
 * for the same user, application, and title.
 */
export async function createNotification({
  userId,
  title,
  message,
  type = 'INFO',
  relatedApplicationId,
}: CreateNotificationParams): Promise<void> {
  try {
    const query: Record<string, unknown> = {
      userId,
      title,
      isRead: false,
    };
    if (relatedApplicationId) {
      query.relatedApplicationId = relatedApplicationId;
    }

    const existing = await Notification.exists(query);
    if (existing) return;

    await Notification.create({
      userId,
      title,
      message,
      type,
      relatedApplicationId,
      isRead: false,
    });
  } catch (err) {
    console.error('Failed to create notification:', err);
  }
}

export async function notifySuperAdmins({
  title,
  message,
  type = 'INFO',
  relatedApplicationId,
}: Omit<CreateNotificationParams, 'userId'>): Promise<void> {
  try {
    const admins = await User.find({
      role: 'SUPER_ADMIN',
      isActive: true,
    })
      .select('_id')
      .lean();

    await Promise.all(
      admins.map((admin) =>
        createNotification({
          userId: admin._id,
          title,
          message,
          type,
          relatedApplicationId,
        })
      )
    );
  } catch (err) {
    console.error('Failed to notify Super Admins:', err);
  }
}
