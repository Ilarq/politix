import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { checkRateLimit, rateLimitKey } from '@/lib/rate-limit-memory';

type RateLimitOpts = {
  routeId: string;
  /** Max requests per window per IP (or per user if userId set). */
  max: number;
  windowMs: number;
  userId?: string | null;
};

/**
 * Returns 429 JSON if over limit; otherwise null (caller continues).
 */
export function enforceRateLimit(req: NextRequest, opts: RateLimitOpts): NextResponse | null {
  const key = rateLimitKey(opts.routeId, req, opts.userId);
  const result = checkRateLimit(key, opts.max, opts.windowMs);
  if (result.ok) return null;
  return NextResponse.json(
    { error: 'Too many requests', retryAfter: result.retryAfterSec },
    {
      status: 429,
      headers: { 'Retry-After': String(result.retryAfterSec) },
    }
  );
}

/** Strip stack traces and internal details from API error payloads in production. */
export function safeApiError(
  message: string,
  status: number,
  details?: unknown
): NextResponse {
  const dev = process.env.NODE_ENV === 'development';
  return NextResponse.json(
    dev && details !== undefined ? { error: message, details } : { error: message },
    { status }
  );
}
