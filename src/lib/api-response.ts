import { NextResponse } from 'next/server';
import { ZodError } from 'zod';

export function apiSuccess<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function apiError(
  message: string,
  status = 400,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    details ? { error: message, details } : { error: message },
    { status }
  );
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ZodError) {
    const fieldErrors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return NextResponse.json(
      {
        error: fieldErrors[0]?.message || 'Validation failed',
        details: fieldErrors,
      },
      { status: 400 }
    );
  }

  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: number }).code === 11000
  ) {
    const keyPattern = (err as { keyPattern?: Record<string, unknown> }).keyPattern;
    const dupField = keyPattern ? Object.keys(keyPattern)[0] : undefined;
    return NextResponse.json(
      {
        error: dupField
          ? `A record with this ${dupField} already exists.`
          : 'A record with this unique value already exists.',
      },
      { status: 409 }
    );
  }

  console.error('API Error:', err);
  const message =
    err instanceof Error ? err.message : 'An unexpected server error occurred.';
  return NextResponse.json({ error: message }, { status: 500 });
}
