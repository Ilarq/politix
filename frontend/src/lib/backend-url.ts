/**
 * Base URL for the Express API when called from Next.js Route Handlers (server-side).
 *
 * - Prefer `BACKEND_URL` (server-only on Vercel; not exposed to the browser).
 * - Fall back to `NEXT_PUBLIC_BACKEND_URL` (must be set in Vercel if you proxy from Next).
 * - On Vercel, if neither is set, return null — do not use localhost (causes 502).
 * - Local dev defaults to http://127.0.0.1:3001
 */
export function getServerBackendBaseUrl(): string | null {
  const raw = (process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || '').trim();
  if (raw) {
    return raw.replace(/\/$/, '');
  }
  if (process.env.VERCEL) {
    return null;
  }
  return 'http://127.0.0.1:3001';
}

/** Node fetch on some hosts resolves `localhost` to IPv6 first; Express often listens on IPv4 only. */
export function normalizeBackendUrlForFetch(base: string): string {
  if (base.includes('localhost')) {
    return base.replace('localhost', '127.0.0.1');
  }
  return base;
}
