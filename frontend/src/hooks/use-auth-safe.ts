import { useAuth, useUser, useClerk } from '@clerk/nextjs';
import { useEffect } from 'react';

// Safe wrapper for Clerk hooks that handles missing auth gracefully
export function useAuthSafe() {
  try {
    const auth = useAuth();
    
    // Clear localStorage anonymous ID when user signs in
    // This ensures votes are tied to account, not device
    useEffect(() => {
      if (auth.isSignedIn && auth.userId && typeof window !== 'undefined') {
        // Clear any device-based IDs to prevent cross-account contamination
        localStorage.removeItem('politix-user-id');
        localStorage.removeItem('anonymousId');
      }
    }, [auth.isSignedIn, auth.userId]);
    
    return {
      ...auth,
      isLoaded: auth.isLoaded ?? true,
    };
  } catch (error) {
    console.warn('Clerk auth not available, returning default values');
    return {
      isSignedIn: false,
      getToken: async () => null,
      userId: null,
      sessionId: null,
      orgId: null,
      orgRole: null,
      orgSlug: null,
      signOut: async () => {},
      signOutCallbackUrl: undefined,
      isLoaded: true,
    };
  }
}

export function useUserSafe() {
  try {
    return useUser();
  } catch (error) {
    console.warn('Clerk user not available, returning default values');
    return {
      user: null,
      isLoaded: true,
      isSignedIn: false,
    };
  }
}

export function useClerkSafe() {
  try {
    return useClerk();
  } catch (error) {
    console.warn('Clerk not available, returning default values');
    return {
      session: null,
      user: null,
      openSignIn: () => {},
      openSignUp: () => {},
      openUserProfile: () => {},
      signOut: async () => {},
    };
  }
}
