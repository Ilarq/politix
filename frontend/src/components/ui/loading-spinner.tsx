'use client';

import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const SIZE_CLASS = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
  xl: 'h-12 w-12',
  '2xl': 'h-16 w-16',
  '3xl': 'h-32 w-32',
} as const;

export type LoadingSpinnerSize = keyof typeof SIZE_CLASS;

export interface LoadingSpinnerProps {
  /** @default 'md' */
  size?: LoadingSpinnerSize;
  className?: string;
  'aria-label'?: string;
}

/**
 * App-wide loading indicator — same Lucide `Loader2` + `text-primary` everywhere.
 * Override color with `className` (e.g. `text-white` on solid buttons).
 */
export function LoadingSpinner({
  size = 'md',
  className,
  'aria-label': ariaLabel = 'Loading',
}: LoadingSpinnerProps) {
  return (
    <Loader2
      className={cn('animate-spin text-primary shrink-0', SIZE_CLASS[size], className)}
      aria-label={ariaLabel}
      role="status"
    />
  );
}
