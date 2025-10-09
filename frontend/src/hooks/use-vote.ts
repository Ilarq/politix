import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '@clerk/nextjs'
import { useUserPreferences } from './use-user-preferences'
import toast from 'react-hot-toast'

interface UseVoteProps {
  postId: string
  initialUpvotes: number
  initialDownvotes: number
}

export function useVote({ postId, initialUpvotes, initialDownvotes }: UseVoteProps) {
  const { isSignedIn, getToken, isLoaded } = useAuth()
  const { getPreference, setPreference, offlineMode } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)
  const [userVote, setUserVote] = useState<number | null>(null) // 1 for upvote, -1 for downvote, null for no vote

  // Sync local state with props
  useEffect(() => {
    console.log('useVote syncing with props - initialUpvotes:', initialUpvotes, 'initialDownvotes:', initialDownvotes)
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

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
        // Update vote counts and user vote status
        setUpvotes(data.upvotes);
        setDownvotes(data.downvotes);
        setUserVote(data.userVote);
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
    
    setLoading(true)
    try {
      // In offline mode, simulate voting locally
      if (offlineMode) {
        const currentVote = userVote
        let newUpvotes = upvotes
        let newDownvotes = downvotes
        let newUserVote: number | null = null

        if (currentVote === value) {
          // Toggle off - remove vote
          if (value === 1) newUpvotes = Math.max(0, upvotes - 1)
          else newDownvotes = Math.max(0, downvotes - 1)
          newUserVote = null
        } else {
          // Change vote or add new vote
          if (currentVote === 1) newUpvotes = Math.max(0, upvotes - 1)
          else if (currentVote === -1) newDownvotes = Math.max(0, downvotes - 1)
          
          if (value === 1) newUpvotes += 1
          else newDownvotes += 1
          newUserVote = value
        }

        setUpvotes(newUpvotes)
        setDownvotes(newDownvotes)
        setUserVote(newUserVote)

        // Store offline votes in localStorage
        const offlineVotes = JSON.parse(localStorage.getItem('politix_offline_votes') || '{}')
        offlineVotes[postId] = { upvotes: newUpvotes, downvotes: newDownvotes, userVote: newUserVote }
        localStorage.setItem('politix_offline_votes', JSON.stringify(offlineVotes))

        toast.success('Vote recorded (offline mode)')
        return { upvotes: newUpvotes, downvotes: newDownvotes, userVote: newUserVote }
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

      const response = await fetch('/api/vote', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          postId,
          value,
          userId,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to vote')
      }

      const data = await response.json()
      console.log('Vote API response data:', data)
      console.log('Setting upvotes to:', data.upvotes)
      console.log('Setting downvotes to:', data.downvotes)
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      setUserVote(data.userVote) // Update user's vote status
      console.log('Updated local state - upvotes:', data.upvotes, 'downvotes:', data.downvotes)
      return data
    } catch (error) {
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