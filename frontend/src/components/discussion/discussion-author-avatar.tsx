'use client';

import { useUser } from '@clerk/nextjs';
import { cn } from '@/lib/utils';

function authorInitial(displayName: string) {
  const c = displayName.trim().charAt(0);
  return c ? c.toUpperCase() : '?';
}

type Props = {
  displayName: string;
  authorUserId?: string | null;
  /** Clerk profile image URL from server (`clerkClient.users.getUser`) — shown for any user. */
  authorImageUrl?: string | null;
  size?: 'md' | 'sm';
};

/**
 * Shows Clerk profile photo when `authorImageUrl` is provided (any author), or for the
 * signed-in user from `useUser()` when viewing yourself without a server URL yet.
 * Otherwise initials (same as sidebar).
 */
export function DiscussionAuthorAvatar({
  displayName,
  authorUserId,
  authorImageUrl,
  size = 'md',
}: Props) {
  const { user } = useUser();
  const uid = authorUserId ?? '';
  const clerkId = user?.id ?? '';
  const isSelf = Boolean(uid && clerkId && String(uid) === String(clerkId));
  const resolvedUrl =
    (authorImageUrl && String(authorImageUrl).trim()) ||
    (isSelf ? user?.imageUrl : undefined);
  const box = size === 'md' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'md' ? 'text-sm' : 'text-xs';

  if (resolvedUrl) {
    return (
      <div
        className={cn(
          'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100',
          box
        )}
      >
        <img src={resolvedUrl} alt="" className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-blue-100', box)}
    >
      <span className={cn('font-semibold text-blue-600', textSize)}>{authorInitial(displayName)}</span>
    </div>
  );
}
