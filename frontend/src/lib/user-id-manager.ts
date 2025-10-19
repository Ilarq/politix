/**
 * Centralized user ID management for consistent user identification across the app
 * This ensures that each user (authenticated or anonymous) gets a consistent ID
 */

const USER_ID_STORAGE_KEY = 'politix-user-id';
const ANONYMOUS_ID_PREFERENCE_KEY = 'anonymousId';

/**
 * Get a consistent user ID for the current user
 * - For authenticated users: returns Clerk user ID
 * - For anonymous users: generates and stores a consistent anonymous ID
 */
export function getConsistentUserId(clerkUserId?: string | null, isSignedIn?: boolean): string {
  // If user is signed in and we have a Clerk user ID, use that
  if (isSignedIn && clerkUserId) {
    return clerkUserId;
  }

  // For anonymous users, generate a consistent ID
  if (typeof window !== 'undefined') {
    // Try to get existing ID from localStorage first
    let userId = localStorage.getItem(USER_ID_STORAGE_KEY);
    
    if (!userId) {
      // Generate a new consistent anonymous ID
      userId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 8)}`;
      localStorage.setItem(USER_ID_STORAGE_KEY, userId);
    }
    
    return userId;
  }

  // Fallback for server-side rendering
  return `anon-${Date.now()}-${Math.random().toString(36).substr(2, 8)}`;
}

/**
 * Get user ID from localStorage (for client-side use)
 */
export function getStoredUserId(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem(USER_ID_STORAGE_KEY);
  }
  return null;
}

/**
 * Set user ID in localStorage (for client-side use)
 */
export function setStoredUserId(userId: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(USER_ID_STORAGE_KEY, userId);
  }
}

/**
 * Clear stored user ID (for logout)
 */
export function clearStoredUserId(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(USER_ID_STORAGE_KEY);
  }
}

/**
 * Generate a consistent user ID for API requests
 * This should be used when making API calls to ensure the same user ID is used
 */
export function generateApiUserId(clerkUserId?: string | null, isSignedIn?: boolean): string {
  return getConsistentUserId(clerkUserId, isSignedIn);
}
