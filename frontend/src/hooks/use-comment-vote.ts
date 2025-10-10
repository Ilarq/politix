import { useState, useEffect } from 'react'
import { useAuth } from '@clerk/nextjs'
import { useUserPreferences } from './use-user-preferences'
import toast from 'react-hot-toast'

export function useCommentVote(commentId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, getToken } = useAuth()
  const { getPreference, setPreference, offlineMode } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)

  // Fetch initial vote counts
  useEffect(() => {
    const fetchVoteCounts = async () => {
      try {
        // Generate a consistent user ID
        let userId = null;
        if (isSignedIn) {
          // For signed-in users, don't send userId - let the API route handle getting the Clerk userId
          userId = null; // API will get real userId from Clerk auth
        } else if (typeof window !== 'undefined') {
          // For anonymous users, generate a consistent ID
          let anonymousId = getPreference('anonymousId', '');
          if (!anonymousId) {
            anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
            setPreference('anonymousId', anonymousId);
          }
          userId = anonymousId;
        }

        const url = userId ? `/api/comments/${commentId}/votes?userId=${userId}` : `/api/comments/${commentId}/votes`;
        console.log('Fetching vote counts from:', url);
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json()
          console.log('Vote fetch response:', data);
          if (data.success && data.data) {
            // Handle wrapped response structure
            console.log('Setting vote counts (wrapped):', data.data.upvotes, data.data.downvotes);
            setUpvotes(data.data.upvotes)
            setDownvotes(data.data.downvotes)
          } else if (data.upvotes !== undefined && data.downvotes !== undefined) {
            // Handle direct response structure
            console.log('Setting vote counts (direct):', data.upvotes, data.downvotes);
            setUpvotes(data.upvotes)
            setDownvotes(data.downvotes)
          } else {
            console.log('Vote fetch failed - no valid vote data:', data);
          }
        } else {
          console.log('Vote fetch failed with status:', response.status);
        }
      } catch (error) {
        // Silent error handling
      }
    }
    
    fetchVoteCounts()
  }, [commentId, isSignedIn, getPreference, setPreference])

  const handleVote = async (value: number) => {
    setLoading(true)
    try {
      // In offline mode, simulate voting locally
      if (offlineMode) {
        // Simple toggle logic for offline mode
        let newUpvotes = upvotes
        let newDownvotes = downvotes

        if (value === 1) {
          // Upvote
          if (upvotes > 0) {
            newUpvotes = upvotes - 1 // Toggle off
          } else {
            newUpvotes = upvotes + 1
            if (downvotes > 0) newDownvotes = downvotes - 1 // Remove downvote if exists
          }
        } else {
          // Downvote
          if (downvotes > 0) {
            newDownvotes = downvotes - 1 // Toggle off
          } else {
            newDownvotes = downvotes + 1
            if (upvotes > 0) newUpvotes = upvotes - 1 // Remove upvote if exists
          }
        }

        setUpvotes(newUpvotes)
        setDownvotes(newDownvotes)

        // Store offline comment votes in localStorage
        const offlineCommentVotes = JSON.parse(localStorage.getItem('politix_offline_comment_votes') || '{}')
        offlineCommentVotes[commentId] = { upvotes: newUpvotes, downvotes: newDownvotes }
        localStorage.setItem('politix_offline_comment_votes', JSON.stringify(offlineCommentVotes))

        toast.success('Vote recorded (offline mode)')
        return { upvotes: newUpvotes, downvotes: newDownvotes }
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
        // For signed-in users, don't send userId - let the API route handle getting the Clerk userId
        userId = null; // API will get real userId from Clerk auth
      } else if (typeof window !== 'undefined') {
        // For anonymous users, generate a consistent ID
        let anonymousId = getPreference('anonymousId', '');
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          setPreference('anonymousId', anonymousId);
        }
        userId = anonymousId;
      }

      console.log('Submitting vote:', { commentId, value, userId });
      const response = await fetch(`/api/test-comment-vote-new`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ commentId, value, userId }),
      })
      if (!response.ok) {
        console.log('Vote submission failed with status:', response.status);
        throw new Error('Failed to vote')
      }
      const data = await response.json()
      console.log('Vote submission response:', data);
      
      // Handle different response structures
      let newUpvotes = 0;
      let newDownvotes = 0;
      
      if (data.success && data.data) {
        // Wrapped response structure
        newUpvotes = data.data.upvotes || 0;
        newDownvotes = data.data.downvotes || 0;
      } else if (data.upvotes !== undefined && data.downvotes !== undefined) {
        // Direct response structure
        newUpvotes = data.upvotes || 0;
        newDownvotes = data.downvotes || 0;
      }
      
      console.log('Extracted vote counts:', newUpvotes, newDownvotes);
      setUpvotes(newUpvotes)
      setDownvotes(newDownvotes)
      console.log('Updated vote counts:', newUpvotes, newDownvotes);
      return { upvotes: newUpvotes, downvotes: newDownvotes }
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
  }
}