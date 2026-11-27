import { NextRequest } from 'next/server';
import { AuditLog } from '@/models/AuditLog';

interface AuditParams {
  actorId?: string;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  request?: NextRequest;
}

/**
 * Records an audit log entry without interrupting the primary request flow.
 */
export async function recordAuditLog({
  actorId,
  actorRole,
  action,
  resourceType,
  resourceId,
  details,
  request,
}: AuditParams): Promise<void> {
  try {
    const ipAddress =
      request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request?.headers.get('x-real-ip') ||
      'unknown';

    await AuditLog.create({
      actorId: actorId || undefined,
      actorRole,
      action,
      resourceType,
      resourceId,
      details,
      ipAddress,
    });
  } catch (err) {
    console.error('Failed to record audit log:', err);
  }
}
