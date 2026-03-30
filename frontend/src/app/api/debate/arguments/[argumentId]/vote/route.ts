import { NextRequest, NextResponse } from 'next/server';
import { getServerBackendBaseUrl, normalizeBackendUrlForFetch } from '@/lib/backend-url';
import { getInternalProxyAuthHeaders } from '@/lib/debate-proxy-internal';
import {
  invalidUpstreamJsonResponse,
  selfProxyMisconfigResponse,
  upstreamUnreachableResponse,
  wouldSelfProxyToNextHost,
} from '@/lib/debate-proxy-helpers';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  request: NextRequest,
  { params }: { params: { argumentId: string } }
) {
  const base = getServerBackendBaseUrl();
  if (!base) {
    return NextResponse.json(
      {
        error:
          'Backend URL is not configured. Set BACKEND_URL or NEXT_PUBLIC_BACKEND_URL in Vercel.',
      },
      { status: 503 }
    );
  }

  const host = request.headers.get('host');
  if (wouldSelfProxyToNextHost(base, host)) {
    return selfProxyMisconfigResponse(false);
  }

  const internal = await getInternalProxyAuthHeaders(request);
  if (!internal.ok) {
    return internal.response;
  }

  try {
    const { argumentId } = params;
    if (!argumentId) {
      return NextResponse.json({ error: 'Missing submission id' }, { status: 400 });
    }

    const url = normalizeBackendUrlForFetch(base);
    const body = await request.text();

    const response = await fetch(`${url}/api/debate/arguments/${argumentId}/vote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...internal.headers,
      },
      body,
      cache: 'no-store',
    });

    const text = await response.text();
    if (!response.ok) {
      return NextResponse.json(
        { error: text || 'Failed to vote' },
        { status: response.status }
      );
    }

    try {
      return NextResponse.json(text.trim() ? JSON.parse(text) : {});
    } catch {
      return invalidUpstreamJsonResponse('[debate/arguments/:id/vote] POST', text);
    }
  } catch (e) {
    console.error('[debate/arguments/:id/vote] POST proxy error:', e);
    return upstreamUnreachableResponse(e);
  }
}
