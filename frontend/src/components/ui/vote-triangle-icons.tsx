import React, { forwardRef } from 'react';
import type { SVGProps } from 'react';
import { Triangle } from 'lucide-react';
import { cn } from '@/lib/utils';

type VoteTriangleProps = SVGProps<SVGSVGElement>;

const defaultIconClass = 'h-2.5 w-2.5 shrink-0';

/**
 * Lucide `Triangle` (rounded-corner triangle) for upvotes.
 * Downvote uses the same glyph rotated 180° on a static wrapper so Framer Motion
 * `rotate` animations on the inner SVG do not cancel the flip.
 */
export const VoteUpIcon = forwardRef<SVGSVGElement, VoteTriangleProps>(function VoteUpIcon(
  { className, ...props },
  ref
) {
  return (
    <Triangle ref={ref} className={cn(defaultIconClass, className)} {...props} aria-hidden />
  );
});

export const VoteDownIcon = forwardRef<SVGSVGElement, VoteTriangleProps>(function VoteDownIcon(
  { className, ...props },
  ref
) {
  return (
    <span className="inline-flex shrink-0 rotate-180" aria-hidden>
      <Triangle ref={ref} className={cn(defaultIconClass, className)} {...props} aria-hidden />
    </span>
  );
});
