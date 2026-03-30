/**
 * Scrolls an element into view after layout (and optional CSS animation) so expand/collapse
 * UIs don’t leave the user stranded off-screen.
 */
export type ScrollIntoViewComfortablyOptions = {
  delayMs?: number;
  behavior?: ScrollBehavior;
  block?: ScrollLogicalPosition;
  inline?: ScrollLogicalPosition;
};

export function scrollIntoViewComfortably(
  element: HTMLElement | null | undefined,
  options?: ScrollIntoViewComfortablyOptions
): void {
  if (typeof window === 'undefined' || !element) return;

  const {
    delayMs = 0,
    behavior = 'smooth',
    block = 'nearest',
    inline = 'nearest',
  } = options ?? {};

  const run = () => {
    element.scrollIntoView({ behavior, block, inline });
  };

  if (delayMs > 0) {
    window.setTimeout(() => {
      requestAnimationFrame(run);
    }, delayMs);
  } else {
    requestAnimationFrame(() => requestAnimationFrame(run));
  }
}
