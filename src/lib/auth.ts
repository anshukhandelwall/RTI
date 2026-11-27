import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { User, type UserRole } from '@/models/User';
import {
  SESSION_COOKIE_NAME,
  type SessionPayload,
  signSessionToken,
  verifySessionToken,
  getDashboardPathForRole,
} from './session';

export {
  SESSION_COOKIE_NAME,
  type SessionPayload,
  signSessionToken,
  verifySessionToken,
  getDashboardPathForRole,
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  passwordHash?: string | null
): Promise<boolean> {
  if (!password || !passwordHash || typeof passwordHash !== 'string') {
    return false;
  }
  return bcrypt.compare(password, passwordHash);
}

export async function getSession(
  request?: NextRequest
): Promise<SessionPayload | null> {
  let token: string | undefined;

  if (request) {
    token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!token) return null;
  return verifySessionToken(token);
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function requireAuth(
  request: NextRequest,
  allowedRoles?: UserRole[]
): Promise<
  | { session: SessionPayload; errorResponse?: never }
  | { session?: never; errorResponse: NextResponse }
> {
  const session = await getSession(request);
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Authentication required. Please log in.' },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Forbidden. You do not have permission to perform this action.' },
        { status: 403 }
      ),
    };
  }

  // Verify user is still active and tokenVersion has not been invalidated (e.g. password reset)
  await connectDB();
  const dbUser = await User.findById(session.userId)
    .select('isActive tokenVersion')
    .lean();

  if (
    !dbUser ||
    !dbUser.isActive ||
    (dbUser.tokenVersion ?? 0) !== (session.tokenVersion ?? 0)
  ) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Session expired or invalidated. Please log in again.' },
        { status: 401 }
      ),
    };
  }

  return { session };
}
