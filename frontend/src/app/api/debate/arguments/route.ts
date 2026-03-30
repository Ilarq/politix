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

function backendNotConfiguredResponse() {
  return NextResponse.json(
    {
      error:
        'Backend URL is not configured. In Vercel, set BACKEND_URL or NEXT_PUBLIC_BACKEND_URL to your Express API origin (e.g. https://api.example.com).',
      submissions: [],
    },
    { status: 503 }
  );
}

/** List community submissions (public). */
export async function GET(request: NextRequest) {
  const base = getServerBackendBaseUrl();
  if (!base) {
    return backendNotConfiguredResponse();
  }

  const host = request.headers.get('host');
  if (wouldSelfProxyToNextHost(base, host)) {
    return selfProxyMisconfigResponse(true);
  }

  const url = normalizeBackendUrlForFetch(base);

  try {
    const response = await fetch(`${url}/api/debate/arguments`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    const text = await response.text();
    if (!response.ok) {
      try {
        const json = text.trim() ? JSON.parse(text) : {};
        return NextResponse.json(json, { status: response.status });
      } catch {
        return NextResponse.json(
          { error: text || 'Failed to load submissions' },
          { status: response.status }
        );
      }
    }

    try {
      return NextResponse.json(text.trim() ? JSON.parse(text) : {});
    } catch {
      return invalidUpstreamJsonResponse('[debate/arguments] GET', text);
    }
  } catch (e) {
    console.error('[debate/arguments] GET proxy error:', e);
    return upstreamUnreachableResponse(e);
  }
}

/** Create submission (auth required on backend). */
export async function POST(request: NextRequest) {
  const base = getServerBackendBaseUrl();
  if (!base) {
    return backendNotConfiguredResponse();
  }

  const host = request.headers.get('host');
  if (wouldSelfProxyToNextHost(base, host)) {
    return selfProxyMisconfigResponse(true);
  }

  const internal = await getInternalProxyAuthHeaders(request);
  if (!internal.ok) {
    return internal.response;
  }

  const url = normalizeBackendUrlForFetch(base);

  try {
    const body = await request.text();

    const response = await fetch(`${url}/api/debate/arguments`, {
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
        { error: text || 'Failed to create submission' },
        { status: response.status }
      );
    }

    try {
      return NextResponse.json(text.trim() ? JSON.parse(text) : {});
    } catch {
      return invalidUpstreamJsonResponse('[debate/arguments] POST', text);
    }
  } catch (e) {
    console.error('[debate/arguments] POST proxy error:', e);
    return upstreamUnreachableResponse(e);
  }
}
