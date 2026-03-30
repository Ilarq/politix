import { NextResponse } from 'next/server';

/** Safe to log / return; helps debug ECONNREFUSED, TLS, etc. */
export function serializeFetchError(e: unknown): string {
  if (e instanceof Error) {
    const cause = (e as Error & { cause?: unknown }).cause;
    if (cause && typeof cause === 'object' && 'code' in cause) {
      return `${e.message} (${String((cause as { code: unknown }).code)})`;
    }
    return e.message;
  }
  return String(e);
}

/**
 * If BACKEND_URL matches the incoming Host, server-side fetch targets this same Next app → infinite proxy / failure → 502.
 * Express must be on a different origin (e.g. api.example.com).
 */
export function wouldSelfProxyToNextHost(base: string, requestHost: string | null): boolean {
  if (!requestHost) return false;
  try {
    const normalized = base.includes('://') ? base : `https://${base}`;
    const backendHostname = new URL(normalized).hostname.toLowerCase();
    const incoming = requestHost.split(':')[0]?.toLowerCase() ?? '';
    return backendHostname === incoming;
  } catch {
    return false;
  }
}

export function selfProxyMisconfigResponse(includeSubmissions: boolean) {
  const body: Record<string, unknown> = {
    error:
      'BACKEND_URL points to this Next.js host, which causes infinite proxying. Set BACKEND_URL or NEXT_PUBLIC_BACKEND_URL to your Express API origin (e.g. https://api.yourdomain.com), not the frontend URL.',
  };
  if (includeSubmissions) {
    body.submissions = [];
  }
  return NextResponse.json(body, { status: 503 });
}

export function upstreamUnreachableResponse(e: unknown) {
  return NextResponse.json(
    {
      error:
        'Could not reach the API server. Check BACKEND_URL / NEXT_PUBLIC_BACKEND_URL and that the backend is deployed.',
      details: serializeFetchError(e),
    },
    { status: 502 }
  );
}

export function invalidUpstreamJsonResponse(prefix: string, text: string) {
  console.error(`${prefix} invalid JSON from backend (first 200 chars):`, text.slice(0, 200));
  return NextResponse.json(
    {
      error: 'Invalid response from backend',
      hint: 'The URL may point at this Next app or return HTML (redirect/login) instead of JSON.',
    },
    { status: 502 }
  );
}
