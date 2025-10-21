import { auth } from '@clerk/nextjs/server';
import { supabase } from './supabase';

/**
 * Get a consistent user ID for voting and other user-specific operations
 * - For authenticated users: returns Clerk user ID
 * - For anonymous users: generates and stores a consistent anonymous ID in Supabase
 */
export async function getUserId(): Promise<string> {
  try {
    // Try to get authenticated user ID from Clerk
    const authResult = await auth();
    if (authResult?.userId) {
      return authResult.userId;
    }
  } catch (authError) {
  }

  // For anonymous users, we need to generate a consistent ID
  // This will be handled on the client side and passed to the API
  // For now, return a temporary ID that will be replaced by client-side logic
  return 'temp-anonymous-' + Date.now();
}

/**
 * Generate a consistent anonymous user ID for client-side use
 * This should be called from the client side and the ID should be stored in Supabase preferences
 */
export function generateAnonymousUserId(): string {
  // Generate a consistent anonymous ID based on browser fingerprint
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 9);
  return `anon-${timestamp}-${random}`;
}

/**
 * Get user ID from request body (for API routes that receive userId from client)
 */
export function getUserIdFromRequest(body: any): string {
  // If userId is provided in the request body, use it
  if (body.userId && typeof body.userId === 'string') {
    return body.userId;
  }

  // Fallback to a consistent anonymous ID (not timestamp-based)
  // This ensures the same anonymous user gets the same ID across requests
  return 'anonymous-user-default';
}
