'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { AFFILIATION_PREFS_PENDING } from '@/lib/comment-political-affiliation';

export interface PoliticalAffiliationBadgeProps {
  affiliation: string | null | undefined;
  className?: string;
  /** When true (default), shows a neutral pill when affiliation is unknown / not set */
  alwaysShow?: boolean;
}

function normalizeKey(aff: string) {
  return aff.trim().toLowerCase().replace(/_/g, ' ');
}

function isUnaffiliated(aff: string | null | undefined): boolean {
  if (aff == null || aff === '') return true;
  const k = normalizeKey(aff);
  return k === 'not affiliated' || k === 'none' || k === 'prefer not to say';
}

function getAffiliationStyle(key: string): { border: string; bg: string; text: string } {
  switch (key) {
    case 'democrat':
      return {
        border: 'border-blue-200/80 dark:border-blue-800/50',
        bg: 'bg-blue-500/[0.07] dark:bg-blue-500/[0.12]',
        text: 'text-blue-800 dark:text-blue-300',
      };
    case 'republican':
      return {
        border: 'border-red-200/80 dark:border-red-900/45',
        bg: 'bg-red-500/[0.07] dark:bg-red-500/[0.12]',
        text: 'text-red-800 dark:text-red-300',
      };
    case 'independent':
      return {
        border: 'border-zinc-300/90 dark:border-zinc-600',
        bg: 'bg-zinc-500/[0.06] dark:bg-zinc-400/[0.08]',
        text: 'text-zinc-700 dark:text-zinc-300',
      };
    case 'libertarian':
      return {
        border: 'border-amber-200/90 dark:border-amber-800/45',
        bg: 'bg-amber-500/[0.08] dark:bg-amber-500/[0.10]',
        text: 'text-amber-900 dark:text-amber-200',
      };
    case 'green':
    case 'green party':
      return {
        border: 'border-emerald-200/80 dark:border-emerald-800/45',
        bg: 'bg-emerald-500/[0.07] dark:bg-emerald-500/[0.12]',
        text: 'text-emerald-900 dark:text-emerald-300',
      };
    default:
      return {
        border: 'border-zinc-200/90 dark:border-zinc-700',
        bg: 'bg-zinc-500/[0.05] dark:bg-zinc-500/[0.10]',
        text: 'text-zinc-700 dark:text-zinc-400',
      };
  }
}

function formatLabel(key: string): string {
  return key.split(' ').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** Shared shell for affiliation + other label chips (e.g. stock sectors) */
export const AFFILIATION_CHIP_BASE =
  'inline-flex shrink-0 items-center justify-center rounded-md border px-2.5 py-1 text-xs font-semibold uppercase tracking-wide';

/** Horizontal margin so the chip never sits flush against usernames or neighboring chips. Override with `className` (e.g. `mx-0`) when a parent `gap-*` already defines spacing. */
const BADGE_OUTER_SPACING = 'mx-2';

/**
 * Affiliation chip: uppercase label, hairline border, soft tint; `text-xs` + padding so labels don’t clip.
 * Default `mx-2` separates it from adjacent names/chips everywhere. {@link UsernameWithAffiliation} resets margins and uses flex `gap` instead.
 */
export function PoliticalAffiliationBadge({
  affiliation,
  className = '',
  alwaysShow = true,
}: PoliticalAffiliationBadgeProps) {
  if (affiliation === AFFILIATION_PREFS_PENDING) {
    return (
      <span
        className={cn(
          AFFILIATION_CHIP_BASE,
          BADGE_OUTER_SPACING,
          'border-border/60 bg-muted/40 text-muted-foreground animate-pulse',
          className
        )}
        data-affiliation="loading"
      >
        …
      </span>
    );
  }

  const unaffiliated = isUnaffiliated(affiliation);

  if (unaffiliated) {
    if (!alwaysShow) return null;
    return (
      <span
        className={cn(
          AFFILIATION_CHIP_BASE,
          BADGE_OUTER_SPACING,
          'border-border/70 bg-muted/50 text-muted-foreground',
          className
        )}
        data-affiliation="none"
      >
        Unaffiliated
      </span>
    );
  }

  const key = normalizeKey(affiliation!);
  const styles = getAffiliationStyle(key);
  const label = formatLabel(key);

  return (
    <span
      className={cn(
        AFFILIATION_CHIP_BASE,
        BADGE_OUTER_SPACING,
        styles.border,
        styles.bg,
        styles.text,
        className
      )}
      data-affiliation={key}
    >
      {label}
    </span>
  );
}

export function UsernameWithAffiliation({
  name,
  affiliation,
  className,
  nameClassName,
  badgeClassName,
  alwaysShowBadge = true,
}: {
  name: React.ReactNode;
  affiliation: string | null | undefined;
  className?: string;
  nameClassName?: string;
  badgeClassName?: string;
  alwaysShowBadge?: boolean;
}) {
  return (
    <span className={cn('inline-flex min-w-0 max-w-full flex-wrap items-center gap-3', className)}>
      <span className={cn('min-w-0 truncate font-medium', nameClassName)}>{name}</span>
      <PoliticalAffiliationBadge
        affiliation={affiliation}
        alwaysShow={alwaysShowBadge}
        className={cn('mx-0', badgeClassName)}
      />
    </span>
  );
}
