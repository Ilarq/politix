'use client';

import { cn } from '@/lib/utils';
import { repliedToRowClass } from '@/components/discussion/discussion-reply-ui';

type Props = {
  /** Display name of the user being replied to (no affiliation badge here). */
  parentDisplayName: string;
  className?: string;
};

/**
 * Consistent “replied to …” line: same font/color as the label; badge belongs on the author only.
 */
export function RepliedToAttribution({ parentDisplayName, className }: Props) {
  return (
    <span className={cn(repliedToRowClass, className)}>
      <span>replied to</span>
      <span className="min-w-0">{parentDisplayName}</span>
    </span>
  );
}
