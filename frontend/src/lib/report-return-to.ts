/**
 * Safe in-app path for report page "back" navigation (query param `returnTo`).
 * Rejects protocol-relative and absolute URLs.
 */
export function sanitizeReportReturnTo(raw: string | null | undefined): string | null {
  if (raw == null || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (trimmed.includes('://')) return null;
  return trimmed;
}

/** Human-readable label for the report page back link */
export function reportBackLabel(path: string): string {
  const base = path.split('?')[0] || path;
  if (base === '/debate') return 'Back to Live Debate';
  if (base === '/discussions') return 'Back to Discussions';
  if (base.startsWith('/discussions/')) return 'Back to discussion';
  if (base === '/' || base === '') return 'Back to Home';
  if (base.startsWith('/for-you')) return 'Back to For You';
  return 'Back';
}
