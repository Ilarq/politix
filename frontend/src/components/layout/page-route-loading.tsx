'use client';

import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { cn } from '@/lib/utils';

/**
 * Shown during client-side chunk load (dynamic import) and as the default
 * `app/loading` fallback so tab navigations feel responsive immediately.
 */
export function PageRouteLoading({
  title,
  className,
}: {
  title?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'min-h-[60vh] w-full bg-background px-4 py-8 md:px-8',
        className,
      )}
      role="status"
      aria-busy="true"
      aria-label={title ? `Loading ${title}` : 'Loading page'}
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <div className="flex items-center gap-3 text-muted-foreground">
          <LoadingSpinner size="lg" aria-hidden />
          {title ? <span className="text-sm font-medium">{title}</span> : null}
        </div>
        <div className="space-y-3">
          <div className="h-10 w-2/3 max-w-md animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-full animate-pulse rounded bg-muted/80" />
          <div className="h-4 w-full animate-pulse rounded bg-muted/80" />
          <div className="h-4 w-4/5 max-w-lg animate-pulse rounded bg-muted/80" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-48 animate-pulse rounded-xl border border-border bg-card/50" />
          <div className="h-48 animate-pulse rounded-xl border border-border bg-card/50" />
        </div>
      </div>
    </div>
  );
}
