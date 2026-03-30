/**
 * Server-only: award XP via backend internal API (uses INTERNAL_XP_SECRET).
 * Call from Next.js Route Handlers — never import in client components.
 */

/** Avoid IPv6 localhost (::1) vs Express on IPv4-only in dev. */
function getBackendUrl(): string {
  const u = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';
  return u.includes('localhost') ? u.replace('localhost', '127.0.0.1') : u;
}

export function isClerkUserId(id: string | null | undefined): id is string {
  return !!id && typeof id === 'string' && id.startsWith('user_');
}

export type InternalXpActivity =
  | 'CREATE_DISCUSSION'
  | 'JOIN_PRIVATE_DISCUSSION'
  | 'POST_ARGUMENT'
  | 'REPLY'
  | 'CAST_VOTE';

export async function xpAwardActivity(
  userId: string | null | undefined,
  activity: InternalXpActivity
): Promise<void> {
  if (!isClerkUserId(userId)) return;
  const secret = process.env.INTERNAL_XP_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[XP] INTERNAL_XP_SECRET is not set — skipping activity XP');
    }
    return;
  }
  try {
    const res = await fetch(`${getBackendUrl()}/api/xp/internal/award-activity`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': secret,
      },
      body: JSON.stringify({ userId, activity }),
      cache: 'no-store',
    });
    if (!res.ok) {
      const t = await res.text();
      console.error('[XP] award-activity failed', res.status, t);
    }
  } catch (e) {
    console.error('[XP] award-activity error', e);
  }
}

export async function xpPostArgument(userId: string | null | undefined): Promise<void> {
  if (!isClerkUserId(userId)) return;
  const secret = process.env.INTERNAL_XP_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[XP] INTERNAL_XP_SECRET is not set — skipping post-argument XP');
    }
    return;
  }
  try {
    const res = await fetch(`${getBackendUrl()}/api/xp/internal/post-argument`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': secret,
      },
      body: JSON.stringify({ userId }),
      cache: 'no-store',
    });
    if (!res.ok) {
      const t = await res.text();
      console.error('[XP] post-argument failed', res.status, t);
    }
  } catch (e) {
    console.error('[XP] post-argument error', e);
  }
}

/**
 * Mirror backend applyAuthorUpvoteDelta. newValue: 1 up, -1 down, 0 no vote.
 */
export async function xpUpvoteDelta(params: {
  authorId: string | null | undefined;
  voterId: string | null | undefined;
  previousValue: number | null;
  newValue: number;
}): Promise<void> {
  const { authorId, voterId, previousValue, newValue } = params;
  if (!isClerkUserId(authorId) || !isClerkUserId(voterId)) return;
  if (authorId === voterId) return;
  const secret = process.env.INTERNAL_XP_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('[XP] INTERNAL_XP_SECRET is not set — skipping upvote delta');
    }
    return;
  }
  try {
    const res = await fetch(`${getBackendUrl()}/api/xp/internal/upvote-delta`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': secret,
      },
      body: JSON.stringify({
        authorId,
        voterId,
        previousValue,
        newValue,
      }),
      cache: 'no-store',
    });
    if (!res.ok) {
      const t = await res.text();
      console.error('[XP] upvote-delta failed', res.status, t);
    }
  } catch (e) {
    console.error('[XP] upvote-delta error', e);
  }
}
