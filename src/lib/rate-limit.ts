import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { RateLimit } from '@/models/RateLimit';

export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

/**
 * MongoDB-backed rate limiter safe for multi-instance deployments.
 */
export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<{ allowed: true } | { allowed: false; response: NextResponse }> {
  try {
    await connectDB();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + params.windowMs);

    // Reset expired record if TTL hasn't swept it yet
    await RateLimit.deleteOne({
      key: params.key,
      expiresAt: { $lte: now },
    });

    const record = await RateLimit.findOneAndUpdate(
      { key: params.key },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt },
      },
      { upsert: true, new: true }
    ).lean();

    if (record && record.count > params.limit) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((new Date(record.expiresAt).getTime() - now.getTime()) / 1000)
      );
      return {
        allowed: false,
        response: NextResponse.json(
          {
            error: 'Too many requests. Please try again later.',
          },
          {
            status: 429,
            headers: { 'Retry-After': String(retryAfterSec) },
          }
        ),
      };
    }

    return { allowed: true };
  } catch (err) {
    console.error('Rate limiter error (failing open):', err);
    return { allowed: true };
  }
}
