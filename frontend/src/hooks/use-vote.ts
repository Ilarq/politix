import { useState, useEffect } from 'react'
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
  const { getPreference, setPreference } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)
  const [userVote, setUserVote] = useState<number | null>(null) // 1 for upvote, -1 for downvote, null for no vote

  // Sync local state with props
  useEffect(() => {
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

  // Fetch user's current vote status
  const fetchUserVote = async () => {
    if (!isLoaded) {
      console.log('Auth not loaded yet, skipping vote fetch');
      return;
    }

    try {
      const token = await getToken();
      
      // Generate a consistent anonymous user ID if not signed in
      let userId = 'anonymous-user';
      if (!isSignedIn && typeof window !== 'undefined') {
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
        console.log('Fetched vote data for post:', postId, data);
      }
    } catch (error) {
      console.error('Error fetching user vote:', error);
    }
  };

  // Fetch user vote when auth state changes
  useEffect(() => {
    if (isLoaded) {
      fetchUserVote();
    }
  }, [isLoaded, isSignedIn, postId]);

  const handleVote = async (value: number) => {
    setLoading(true)
    try {
      // Get token only if user is signed in
      let token = null;
      if (isSignedIn) {
        try {
          token = await getToken();
        } catch (tokenError) {
          console.warn('Failed to get token:', tokenError);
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

      // Generate a consistent anonymous user ID if not signed in
      let userId = 'anonymous-user';
      if (!isSignedIn && typeof window !== 'undefined') {
        // Try to get or create a consistent anonymous user ID from Supabase preferences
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
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      setUserVote(data.userVote) // Update user's vote status
      return data
    } catch (error) {
      console.error('Error voting:', error)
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