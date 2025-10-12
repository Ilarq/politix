import { useState, useEffect } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import toast from 'react-hot-toast'

export function useCommentVote(commentId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, getToken } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)

  const handleVote = async (value: number) => {
    setLoading(true)
    try {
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

      const response = await fetch('/api/comment-votes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ commentId, voteValue: value, userId }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to vote')
      }
      
      const data = await response.json()
      
      // Update local state with new counts
      setUpvotes(data.upvotes ?? upvotes)
      setDownvotes(data.downvotes ?? downvotes)
      
      // Return updated vote counts from server
      return { 
        upvotes: data.upvotes ?? upvotes, 
        downvotes: data.downvotes ?? downvotes 
      }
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