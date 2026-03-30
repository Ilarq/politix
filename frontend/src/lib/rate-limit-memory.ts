import type { NextRequest } from 'next/server';

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

const MAX_BUCKETS = 50_000;

function prune(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, v] of Array.from(buckets.entries())) {
    if (now > v.resetAt) buckets.delete(k);
    if (buckets.size < MAX_BUCKETS / 2) break;
  }
}

/**
 * Best-effort fixed-window limiter (per server instance / warm lambda).
 * For distributed rate limits, add Upstash Redis or Vercel KV.
 */
export function checkRateLimit(
  key: string,
  max: number,
  windowMs: number
): { ok: true } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  prune(now);
  const b = buckets.get(key);
  if (!b || now > b.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (b.count >= max) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
  }
  b.count += 1;
  return { ok: true };
}

/** Prefer client IP from edge / proxy headers (Vercel sets x-forwarded-for). */
export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const real = req.headers.get('x-real-ip');
  if (real) return real.trim();
  return 'unknown';
}

export function rateLimitKey(routeId: string, req: NextRequest, userId?: string | null): string {
  if (userId) return `${routeId}:u:${userId}`;
  return `${routeId}:ip:${getClientIp(req)}`;
}
