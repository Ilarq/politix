import { verifyToken } from '@clerk/backend';
import { NextRequest, NextResponse } from 'next/server';
import { auth, currentUser, getAuth } from '@clerk/nextjs/server';

/** Clerk session JWT `iss` — must match @clerk/backend VerifyTokenOptions. */
function clerkSessionJwtIssuer(): string {
  const explicit = process.env.CLERK_JWT_ISSUER?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  const domain = process.env.NEXT_PUBLIC_CLERK_DOMAIN?.trim();
  if (domain) {
    const host = domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `https://${host}`;
  }
  return 'https://clerk.debatepolitix.com';
}

/**
 * Next.js verifies the Clerk session; Express trusts `INTERNAL_XP_SECRET` + `x-user-id`
 * (same pattern as /api/xp/internal). Avoids Clerk Express JWT issues when proxying from Next.
 *
 * Important: `auth()` / `getAuth()` often only see the **session cookie**. The browser may send
 * `Authorization: Bearer <jwt>` from `getToken()` without a usable cookie in the Route Handler.
 * We verify that Bearer with `verifyToken` so we can still attach internal headers.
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

  // Bearer from client (`getToken()`): verify in-process so Express gets x-internal-secret + x-user-id.
  if (!userId && incomingAuth && /^Bearer\s+/i.test(incomingAuth)) {
    const raw = incomingAuth.replace(/^Bearer\s+/i, '').trim();
    const clerkSecret = process.env.CLERK_SECRET_KEY?.trim();
    if (raw && clerkSecret) {
      try {
        const payload = await verifyToken(raw, {
          secretKey: clerkSecret,
          issuer: clerkSessionJwtIssuer(),
        });
        const sub = payload.sub;
        if (typeof sub === 'string' && sub.startsWith('user_')) {
          userId = sub;
        }
      } catch {
        // Fall through to Bearer passthrough for Express Clerk middleware.
      }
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
