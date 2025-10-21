import { v4 as uuidv4 } from 'uuid';

/**
 * Centralized user ID management for consistent user identification across the app
 * This ensures that each user (authenticated or anonymous) gets a consistent ID
 */

const LOCAL_STORAGE_KEY = 'politix-user-id';

export function generateApiUserId(clerkUserId?: string | null, isSignedIn?: boolean): string {
  if (isSignedIn && clerkUserId) {
    return clerkUserId;
  }

  // For anonymous users, try to get a persistent ID from local storage
  let persistentId = localStorage.getItem(LOCAL_STORAGE_KEY);

  if (!persistentId) {
    // If no persistent ID, generate a new one
    persistentId = `anon-${uuidv4()}`;
    localStorage.setItem(LOCAL_STORAGE_KEY, persistentId);
  }
  return persistentId;
}

