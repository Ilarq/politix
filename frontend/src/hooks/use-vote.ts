import { useState, useEffect, useCallback } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import toast from 'react-hot-toast'

interface UseVoteProps {
  postId: string
  initialUpvotes: number
  initialDownvotes: number
}

export function useVote({ postId, initialUpvotes, initialDownvotes }: UseVoteProps) {
  const { isSignedIn, getToken, isLoaded } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  // NO LOCAL STATE - Server-side only

  // NO LOCAL STATE - Server-side only

  // Fetch user's current vote status
  const fetchUserVote = useCallback(async () => {
    if (!isLoaded || !postId) {
      return;
    }

    try {
      const token = await getToken();
      
      // Generate a consistent user ID
      let userId = null;
      if (isSignedIn) {
        // For signed-in users, we need to get the actual Clerk userId
        // This should be available from the auth context
        // We'll handle this in the API route using Clerk auth
        userId = 'signed-in-user'; // Placeholder - API will get real userId
      } else if (typeof window !== 'undefined') {
        // For anonymous users, generate a consistent ID
        let anonymousId = getPreference('anonymousId', '');
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          setPreference('anonymousId', anonymousId);
        }
        userId = anonymousId;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`/api/vote/${postId}`, {
        method: 'GET',
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        // NO LOCAL STATE - Server-side only
      }
    } catch (error) {
      // Silent error handling
    }
  }, [isLoaded, isSignedIn, postId, getToken, getPreference, setPreference]);

  // Fetch user vote when auth state changes
  useEffect(() => {
    if (isLoaded) {
      fetchUserVote();
    }
  }, [isLoaded]); // Only depend on isLoaded, not fetchUserVote

  const handleVote = async (value: number) => {
    if (!postId) {
      toast.error('Article ID is missing. Cannot vote.')
      return null
    }
    
    // NO LOCAL STATE - Server-side only
    try {
      // NO OFFLINE MODE - Server-side only
      if (false) {
        // NO LOCAL STATE - Server-side only
        // NO OFFLINE MODE - Server-side only
        toast.success('Vote recorded')
        return { upvotes: initialUpvotes, downvotes: initialDownvotes, userVote: null }
      }

      // Get token only if user is signed in
      let token = null;
      if (isSignedIn) {
        try {
          token = await getToken();
        } catch (tokenError) {
          // Continue without token for anonymous users
        }
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Add authorization header only if we have a token
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Generate a consistent user ID
      let userId = null;
      if (isSignedIn) {
        // For signed-in users, let the API route handle getting the Clerk userId
        userId = 'signed-in-user'; // Placeholder - API will get real userId
      } else if (typeof window !== 'undefined') {
        // For anonymous users, generate a consistent ID
        let anonymousId = getPreference('anonymousId', '');
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          setPreference('anonymousId', anonymousId);
        }
        userId = anonymousId;
      }

      const response = await fetch('/api/article-votes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          articleId: postId,
          voteValue: value,
          userId: userId,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to vote')
      }

      const data = await response.json()
      console.log('Vote API response data:', data)
      console.log('Setting upvotes to:', data.upvotes)
      console.log('Setting downvotes to:', data.downvotes)
      // NO LOCAL STATE - Server-side only
      console.log('Updated local state - upvotes:', data.upvotes, 'downvotes:', data.downvotes)
      return data
    } catch (error) {
      toast.error('Failed to vote. Please try again.')
      return null
    } finally {
      // NO LOCAL STATE - Server-side only
    }
  }

  return {
    upvotes: initialUpvotes,
    downvotes: initialDownvotes,
    loading: false,
    handleVote,
    userVote: null,
  }
}