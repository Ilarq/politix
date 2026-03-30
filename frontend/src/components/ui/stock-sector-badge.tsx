'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { AFFILIATION_CHIP_BASE } from '@/components/ui/political-affiliation-badge';

function normalizeSector(raw: string | null | undefined): string {
  return (raw || 'unknown').trim().toLowerCase();
}

/** Same blue as the original stock cards (`bg-blue-100 text-blue-800`), with border to match affiliation chip shape */
const SECTOR_CHIP_BLUE =
  'border-blue-200/90 dark:border-blue-800/50 bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200';

export interface StockSectorBadgeProps {
  sector: string | null | undefined;
  className?: string;
}

/**
 * Stock sector chip — same shape/typography as political affiliation badges; one blue for every sector.
 */
export function StockSectorBadge({ sector, className }: StockSectorBadgeProps) {
  const label = (sector && sector.trim()) || 'Unknown';

  return (
    <span
      className={cn(AFFILIATION_CHIP_BASE, 'mx-0', SECTOR_CHIP_BLUE, className)}
      data-sector={normalizeSector(label)}
    >
      {label}
    </span>
  );
}
