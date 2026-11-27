import { NextRequest } from 'next/server';
import { clearSessionCookie, getSession } from '@/lib/auth';
import { apiSuccess } from '@/lib/api-response';
import { connectDB } from '@/lib/db';
import { recordAuditLog } from '@/lib/audit';

export async function POST(request: NextRequest) {
  const session = await getSession(request);

  if (session) {
    try {
      await connectDB();
      await recordAuditLog({
        actorId: session.userId,
        actorRole: session.role,
        action: 'USER_LOGOUT',
        resourceType: 'User',
        resourceId: session.userId,
        request,
      });
    } catch {
      // Ignore DB failure on logout so cookie is always cleared
    }
  }

  const response = apiSuccess({ message: 'Logged out successfully' });
  clearSessionCookie(response);
  return response;
}
