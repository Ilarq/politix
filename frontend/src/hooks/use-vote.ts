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
  
  // Local state for optimistic updates
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)
  const [userVote, setUserVote] = useState<'upvote' | 'downvote' | null>(null)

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

      const response = await fetch(`/api/article-votes?articleId=${postId}`, {
        method: 'GET',
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        setUpvotes(data.upvotes || initialUpvotes)
        setDownvotes(data.downvotes || initialDownvotes)
        // Convert numeric userVote to string format
        if (data.userVote === 1) {
          setUserVote('upvote')
        } else if (data.userVote === -1) {
          setUserVote('downvote')
        } else {
          setUserVote(null)
        }
      }
    } catch (error) {
      // Silent error handling
    }
  }, [isLoaded, isSignedIn, postId, getToken, getPreference, setPreference]);

  // Sync with initial values when they change
  useEffect(() => {
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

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
    
    setLoading(true)
    
    // Store original values for rollback
    const originalUpvotes = upvotes
    const originalDownvotes = downvotes
    const originalUserVote = userVote
    
    // Optimistic update
    let newUpvotes = upvotes
    let newDownvotes = downvotes
    let newUserVote: 'upvote' | 'downvote' | null = value === 1 ? 'upvote' : 'downvote'
    
    if (value === 1) {
      // Upvote logic
      if (userVote === 'upvote') {
        // Already upvoted, remove vote
        newUpvotes = upvotes - 1
        newUserVote = null
      } else if (userVote === 'downvote') {
        // Was downvoted, change to upvote
        newUpvotes = upvotes + 1
        newDownvotes = downvotes - 1
      } else {
        // No previous vote, add upvote
        newUpvotes = upvotes + 1
      }
    } else {
      // Downvote logic
      if (userVote === 'downvote') {
        // Already downvoted, remove vote
        newDownvotes = downvotes - 1
        newUserVote = null
      } else if (userVote === 'upvote') {
        // Was upvoted, change to downvote
        newDownvotes = downvotes + 1
        newUpvotes = upvotes - 1
      } else {
        // No previous vote, add downvote
        newDownvotes = downvotes + 1
      }
    }
    
    // Apply optimistic update
    setUpvotes(newUpvotes)
    setDownvotes(newDownvotes)
    setUserVote(newUserVote)
    
    try {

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
      
      // Update with server response
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      // Convert numeric userVote to string format
      if (data.userVote === 1) {
        setUserVote('upvote')
      } else if (data.userVote === -1) {
        setUserVote('downvote')
      } else {
        setUserVote(null)
      }
      
      return data
    } catch (error) {
      // Rollback optimistic update on error
      setUpvotes(originalUpvotes)
      setDownvotes(originalDownvotes)
      setUserVote(originalUserVote)
      
      toast.error('Failed to vote. Please try again.')
      return null
    } finally {
      setLoading(false)
    }
  }

  return {
    upvotes,
    downvotes,
    loading,
    handleVote,
    userVote,
  }
}