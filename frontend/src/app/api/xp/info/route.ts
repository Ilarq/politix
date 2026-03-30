import { NextRequest, NextResponse } from 'next/server';
import { auth, getAuth, currentUser } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

/** Never cache per-user XP; avoid stale 0 XP and wrong-user leakage. */
export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

const noStore = {
  headers: { 'Cache-Control': 'private, no-store, max-age=0' as const },
};

const defaultXp = {
  xp: 0,
  level: 1,
  progress: { current: 0, required: 100, percentage: 0 },
  nextLevelXP: 100,
  totalUpvotesReceived: 0,
  badges: [] as unknown[],
};

function resolveBackendUrl(): string {
  const u = BACKEND_URL;
  // Node fetch on some systems resolves `localhost` to IPv6 first; Express often listens on IPv4 only.
  if (u.includes('localhost')) {
    return u.replace('localhost', '127.0.0.1');
  }
  return u;
}

export async function GET(request: NextRequest) {
  try {
    let userId: string | null = null;

    // Prefer currentUser() — most reliable in App Router for cookie/session-backed requests.
    try {
      const u = await currentUser();
      userId = u?.id ?? null;
    } catch {
      // ignore
    }

    if (!userId) {
      try {
        const authResult = auth();
        userId = authResult?.userId ?? null;
      } catch {
        try {
          userId = getAuth(request)?.userId ?? null;
        } catch {
          return NextResponse.json(defaultXp, noStore);
        }
      }
    }

    if (!userId) {
      return NextResponse.json(defaultXp, noStore);
    }

    // Express requires a Clerk Bearer token; server-side fetch from Next has no session cookie
    // that Express can verify reliably. Use internal secret + userId (same pattern as server-xp.ts).
    const secret = process.env.INTERNAL_XP_SECRET;
    if (!secret) {
      console.error('[XP] INTERNAL_XP_SECRET is not set — cannot load XP from backend');
      return NextResponse.json(defaultXp, noStore);
    }

    const response = await fetch(`${resolveBackendUrl()}/api/xp/internal/user-info`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': secret,
      },
      body: JSON.stringify({ userId }),
      cache: 'no-store',
    });

    if (!response.ok) {
      const t = await response.text();
      console.error('XP info backend error:', response.status, t);
      return NextResponse.json(defaultXp, noStore);
    }

    const data = await response.json();
    return NextResponse.json(data, noStore);
  } catch (error) {
    console.error('Error getting XP info:', error);
    return NextResponse.json(defaultXp, noStore);
  }
}
