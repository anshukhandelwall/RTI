import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db';
import { User, type UserRole } from '@/models/User';
import {
  verifyPassword,
  signSessionToken,
  setSessionCookie,
  getDashboardPathForRole,
} from '@/lib/auth';
import { loginSchema } from '@/lib/validators';
import { apiError, apiSuccess, handleApiError } from '@/lib/api-response';
import { recordAuditLog } from '@/lib/audit';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

function normalizeRole(rawRole: unknown): UserRole {
  if (
    rawRole === 'CITIZEN' ||
    rawRole === 'OFFICER' ||
    rawRole === 'SUPER_ADMIN'
  ) {
    return rawRole;
  }
  const lower = String(rawRole || '').toLowerCase();
  if (lower === 'officer') return 'OFFICER';
  if (lower === 'admin' || lower === 'super_admin') return 'SUPER_ADMIN';
  return 'CITIZEN';
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const rate = await checkRateLimit({
      key: `login:${ip}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) return rate.response;

    const body = await request.json();
    const parsed = loginSchema.parse(body);

    await connectDB();

    // Query raw collection so legacy records storing `password` instead of `passwordHash` are supported
    const user = await User.collection.findOne({ email: parsed.email });
    if (!user) {
      return apiError('Invalid email or password.', 401);
    }

    if (user.isActive === false) {
      return apiError(
        'This account has been deactivated. Contact administrator.',
        403
      );
    }

    const storedHash =
      typeof user.passwordHash === 'string' && user.passwordHash.length > 0
        ? user.passwordHash
        : typeof user.password === 'string' && user.password.length > 0
          ? user.password
          : null;

    const isMatch = await verifyPassword(parsed.password, storedHash);
    if (!isMatch) {
      return apiError('Invalid email or password.', 401);
    }

    const normalizedRole = normalizeRole(user.role);
    const updateSet: Record<string, unknown> = {
      lastLoginAt: new Date(),
    };
    if (!user.passwordHash && storedHash) {
      updateSet.passwordHash = storedHash;
    }
    if (user.role !== normalizedRole) {
      updateSet.role = normalizedRole;
    }

    await User.collection.updateOne(
      { _id: user._id },
      { $set: updateSet }
    );

    const userId = user._id.toString();
    const token = await signSessionToken({
      userId,
      email: String(user.email),
      name: String(user.name),
      role: normalizedRole,
      tokenVersion: typeof user.tokenVersion === 'number' ? user.tokenVersion : 0,
    });

    await recordAuditLog({
      actorId: userId,
      actorRole: normalizedRole,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: userId,
      details: { email: user.email },
      request,
    });

    const response = apiSuccess({
      message: 'Login successful',
      user: {
        id: userId,
        name: user.name,
        email: user.email,
        role: normalizedRole,
        mobile: user.mobile,
        state: user.state,
        district: user.district,
      },
      redirectTo: getDashboardPathForRole(normalizedRole),
    });

    setSessionCookie(response, token);
    return response;
  } catch (err) {
    return handleApiError(err);
  }
}
