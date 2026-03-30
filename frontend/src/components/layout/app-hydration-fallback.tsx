'use client';

import { LoadingSpinner } from '@/components/ui/loading-spinner';

/**
 * Shown until ClientOnly mounts. Mirrors ConditionalLayout chrome so the
 * spinner does not cover the desktop sidebar strip.
 */
export function AppHydrationFallback() {
  return (
    <>
      <div className="flex flex-col min-h-screen w-full md:hidden bg-background">
        <header className="sticky top-0 z-50 border-b border-border bg-card px-4 py-3 flex items-center justify-between">
          <div className="w-10 h-10 shrink-0" aria-hidden />
          <h1 className="text-lg font-semibold text-foreground">Politix</h1>
          <div className="w-10 shrink-0" />
        </header>
        <main className="flex-1 flex flex-col items-center justify-center gap-3 px-8 py-12 text-muted-foreground">
          <LoadingSpinner size="xl" aria-label="Loading" />
          <p className="text-sm">Loading Politix...</p>
        </main>
      </div>

      <div className="hidden md:flex w-full min-h-screen bg-background">
        <aside
          className="fixed top-0 left-0 z-40 h-screen w-64 shrink-0 border-r border-border bg-card shadow-lg p-6"
          aria-hidden
        >
          <div className="font-bold text-2xl text-primary">Politix</div>
        </aside>
        <div className="flex-1 min-h-screen w-full pl-64 flex flex-col items-center justify-center gap-3 pb-safe text-muted-foreground">
          <LoadingSpinner size="xl" aria-label="Loading" />
          <p className="text-sm">Loading Politix...</p>
        </div>
      </div>
    </>
  );
}
