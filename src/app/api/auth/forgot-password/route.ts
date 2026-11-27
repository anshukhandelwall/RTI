import { NextRequest } from 'next/server';
import crypto from 'node:crypto';
import { z } from 'zod';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import { apiSuccess, handleApiError } from '@/lib/api-response';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendPasswordResetEmail } from '@/lib/email';
import { recordAuditLog } from '@/lib/audit';

const forgotSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
});

const GENERIC_RESPONSE =
  'If an account with that email exists, a password reset link has been sent.';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      key: `forgot_password:${ip}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) return rate.response;

    const body = await request.json();
    const { email } = forgotSchema.parse(body);

    await connectDB();
    const user = await User.findOne({ email, isActive: true });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');

      user.resetPasswordTokenHash = tokenHash;
      user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      const appUrl =
        process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      const resetUrl = `${appUrl}/reset-password?token=${rawToken}`;

      void sendPasswordResetEmail(user.email, resetUrl);

      await recordAuditLog({
        actorId: user._id.toString(),
        actorRole: user.role,
        action: 'PASSWORD_RESET_REQUESTED',
        resourceType: 'User',
        resourceId: user._id.toString(),
        request,
      });
    }

    // Never reveal whether an email address exists
    return apiSuccess({ message: GENERIC_RESPONSE });
  } catch (err) {
    return handleApiError(err);
  }
}
