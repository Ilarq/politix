import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser, getAuth } from '@clerk/nextjs/server';

/**
 * Next.js verifies the Clerk session; Express trusts `INTERNAL_XP_SECRET` + `x-user-id`
 * (same pattern as /api/xp/internal). Avoids Clerk Express JWT issues when proxying from Next.
 */
export async function getInternalProxyAuthHeaders(request: NextRequest): Promise<
  { ok: true; headers: Record<string, string> } | { ok: false; response: NextResponse }
> {
  const secret = process.env.INTERNAL_XP_SECRET?.trim();
  const incomingAuth = request.headers.get('authorization')?.trim() || '';

  let userId: string | null = null;
  try {
    const a = await auth();
    userId = a?.userId ?? null;
  } catch {
    userId = null;
  }
  if (!userId) {
    try {
      const u = await currentUser();
      userId = u?.id ?? null;
    } catch {
      userId = null;
    }
  }
  if (!userId) {
    try {
      const a = getAuth(request);
      userId = a?.userId ?? null;
    } catch {
      userId = null;
    }
  }

  // Preferred path: trusted internal header (same pattern as XP internal routes).
  if (secret && userId) {
    return {
      ok: true,
      headers: {
        'x-internal-secret': secret,
        'x-user-id': userId,
      },
    };
  }

  // Local development bridge if INTERNAL_XP_SECRET isn't configured.
  if (process.env.NODE_ENV !== 'production' && userId) {
    return {
      ok: true,
      headers: {
        'x-dev-auth': '1',
        'x-user-id': userId,
      },
    };
  }

  // Fallback path: pass through Bearer token for backend Clerk auth.
  if (incomingAuth) {
    return {
      ok: true,
      headers: {
        Authorization: incomingAuth,
      },
    };
  }

  if (!secret) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            'Unauthorized. Configure INTERNAL_XP_SECRET for internal proxy auth, or send a valid Bearer token.',
        },
        { status: 401 }
      ),
    };
  }

  return {
    ok: false,
    response: NextResponse.json(
      {
        error:
          'Unauthorized. Sign in again, then retry. If this persists, verify CLERK_SECRET_KEY and NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY on Vercel (same Clerk instance as clerk.debatepolitix.com).',
      },
      { status: 401 }
    ),
  };
}
