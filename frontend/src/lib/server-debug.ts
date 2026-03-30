/**
 * Verbose API route logging (preferences, auth traces, affiliation resolution).
 * Set DEBUG_API=1 in .env.local when debugging server routes.
 */
export function apiDebugEnabled(): boolean {
  return process.env.DEBUG_API === '1';
}
