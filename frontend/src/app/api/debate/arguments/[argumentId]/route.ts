import { NextRequest, NextResponse } from 'next/server';
import { getServerBackendBaseUrl, normalizeBackendUrlForFetch } from '@/lib/backend-url';
import { getInternalProxyAuthHeaders } from '@/lib/debate-proxy-internal';
import {
  selfProxyMisconfigResponse,
  upstreamUnreachableResponse,
  wouldSelfProxyToNextHost,
} from '@/lib/debate-proxy-helpers';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function DELETE(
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
    const response = await fetch(`${url}/api/debate/arguments/${argumentId}`, {
      method: 'DELETE',
      headers: {
        ...internal.headers,
      },
      cache: 'no-store',
    });

    const text = await response.text();
    if (!response.ok) {
      return NextResponse.json(
        { error: text || 'Failed to delete submission' },
        { status: response.status }
      );
    }

    try {
      return NextResponse.json(text ? JSON.parse(text) : { success: true });
    } catch {
      return NextResponse.json({ success: true });
    }
  } catch (e) {
    console.error('[debate/arguments/:id] DELETE proxy error:', e);
    return upstreamUnreachableResponse(e);
  }
}
