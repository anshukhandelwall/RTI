import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { User } from '@/models/User';
import {
  hashPassword,
  signSessionToken,
  setSessionCookie,
  getDashboardPathForRole,
} from '@/lib/auth';
import { registerSchema } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';
import { notifySuperAdmins } from '@/lib/notifications';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { sendRegistrationEmail } from '@/lib/email';

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      key: `register:${ip}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) return rate.response;

    const body = await request.json();
    const parsed = registerSchema.parse(body);

    await connectDB();

    const existing = await User.findOne({ email: parsed.email }).lean();
    if (existing) {
      return apiError('An account with this email already exists.', 409);
    }

    const passwordHash = await hashPassword(parsed.password);

    // Role is strictly enforced as CITIZEN on public registration
    const user = await User.create({
      name: parsed.name,
      email: parsed.email,
      passwordHash,
      role: 'CITIZEN',
      mobile: parsed.mobile || undefined,
      address: parsed.address || undefined,
      state: parsed.state || undefined,
      district: parsed.district || undefined,
      isActive: true,
      lastLoginAt: new Date(),
    });

    const token = await signSessionToken({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    });

    await recordAuditLog({
      actorId: user._id.toString(),
      actorRole: user.role,
      action: 'USER_REGISTER',
      resourceType: 'User',
      resourceId: user._id.toString(),
      details: { email: user.email },
      request,
    });

    await notifySuperAdmins({
      title: 'New Citizen Registered',
      message: `${user.name} (${user.email}) registered a new citizen account.`,
      type: 'INFO',
    });

    void sendRegistrationEmail(user.email, user.name);

    const response = apiSuccess(
      {
        message: 'Registration successful',
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          mobile: user.mobile,
          state: user.state,
          district: user.district,
        },
        redirectTo: getDashboardPathForRole(user.role),
      },
      201
    );

    setSessionCookie(response, token);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
