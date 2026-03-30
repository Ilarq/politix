'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';
import { scrollIntoViewComfortably } from '@/lib/scroll-into-view';

/**
 * After a boolean toggles (e.g. show more / show less), scroll the container into view.
 * Skips the first render so initial mount doesn’t jump the page.
 */
export function useScrollIntoViewWhenToggled(
  expanded: boolean,
  containerRef: RefObject<HTMLElement | null>,
  options?: { delayMs?: number; skipInitial?: boolean }
): void {
  const prev = useRef<boolean | null>(null);
  const skipInitial = options?.skipInitial ?? true;
  const delayMs = options?.delayMs ?? 50;

  useLayoutEffect(() => {
    if (skipInitial && prev.current === null) {
      prev.current = expanded;
      return;
    }
    if (prev.current !== expanded) {
      prev.current = expanded;
      scrollIntoViewComfortably(containerRef.current, { delayMs, block: 'nearest' });
    }
  }, [expanded, containerRef, skipInitial, delayMs]);
}
