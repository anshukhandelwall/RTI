import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { hashPassword } from '@/lib/auth';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { recordAuditLog } from '@/lib/audit';

const resetSchema = z.object({
  token: z.string().trim().min(10, 'Invalid reset token'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
});

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      key: `reset_password:${ip}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) return rate.response;

    const body = await request.json();
    const { token, newPassword } = resetSchema.parse(body);

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    await connectDB();

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
      isActive: true,
    }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      return apiError('Invalid or expired password reset token.', 400);
    }

    user.passwordHash = await hashPassword(newPassword);
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpiresAt = undefined;
    // Increment tokenVersion to immediately invalidate all existing JWT sessions
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    await recordAuditLog({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'User',
      resourceId: user._id.toString(),
      request,
    });

    return apiSuccess({
      message: 'Password has been reset successfully. Please sign in.',
    });
  } catch (err) {
    return handleApiError(err);
  }
}
