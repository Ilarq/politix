import { v4 as uuidv4 } from 'uuid';

/**
 * Centralized user ID management for consistent user identification across the app
 * This ensures that each user (authenticated or anonymous) gets a consistent ID
 */

const LOCAL_STORAGE_KEY = 'politix-user-id';

/**
 * @param clerkUserId Pass `useAuth().userId` when the user is signed in — never pass `null` for signed-in flows or vote lookups will use the wrong anonymous id.
 */
export function generateApiUserId(clerkUserId?: string | null, isSignedIn?: boolean): string {
  // CRITICAL: For signed-in users, ALWAYS use Clerk userId - never localStorage
  // This ensures votes are unique per account, not per device
  if (isSignedIn && clerkUserId) {
    // Clear any localStorage ID when user signs in to prevent cross-user contamination
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
    return clerkUserId;
  }

  // For anonymous users only, use a persistent ID from local storage
  // This is only for truly anonymous users (not signed in)
  if (typeof window !== 'undefined') {
    let persistentId = localStorage.getItem(LOCAL_STORAGE_KEY);

    if (!persistentId) {
      // If no persistent ID, generate a new one
      persistentId = `anon-${uuidv4()}`;
      localStorage.setItem(LOCAL_STORAGE_KEY, persistentId);
    }
    return persistentId;
  }
  
  // Fallback for server-side rendering
  return `anon-${uuidv4()}`;
}

