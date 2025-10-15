import { useState, useEffect } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import toast from 'react-hot-toast'

export function useUserReplyVote(replyId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, userId } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [userVote, setUserVote] = useState<'upvote' | 'downvote' | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

  // Load user's current vote status
  useEffect(() => {
    if (isSignedIn && userId) {
      loadUserVote()
    }
  }, [isSignedIn, userId, replyId])

  const loadUserVote = async () => {
    try {
      const response = await fetch(`/api/discussions/user-replies/${replyId}/vote?userId=${userId}`)
      if (response.ok) {
        const data = await response.json()
        setUserVote(data.userVote)
      }
    } catch (error) {
      console.error('Error loading user vote:', error)
    }
  }

  const handleVote = async (voteType: 'upvote' | 'downvote') => {
    if (!isSignedIn) {
      toast.error('Please sign in to vote')
      return null
    }

    setLoading(true)
    try {
      // Generate a consistent user ID
      let currentUserId = userId;
      if (!currentUserId && typeof window !== 'undefined') {
        // For anonymous users, generate a consistent ID
        let anonymousId = getPreference('anonymousId', '');
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          setPreference('anonymousId', anonymousId);
        }
        currentUserId = anonymousId;
      }

      const response = await fetch(`/api/discussions/user-replies/${replyId}/vote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ voteType, userId: currentUserId }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to vote')
      }
      
      const data = await response.json()
      
      // Update local state with new counts
      setUpvotes(data.upvotes ?? upvotes)
      setDownvotes(data.downvotes ?? downvotes)
      
      // Update user's vote status
      if (data.message.includes('removed')) {
        setUserVote(null)
      } else {
        setUserVote(voteType)
      }
      
      toast.success(data.message)
      
      // Return updated vote counts from server
      return { 
        upvotes: data.upvotes ?? upvotes, 
        downvotes: data.downvotes ?? downvotes 
      }
    } catch (error) {
      console.error('Error voting on reply:', error)
      toast.error('Failed to vote. Please try again.')
      return null
    } finally {
      setLoading(false)
    }
  }

  return {
    upvotes,
    downvotes,
    userVote,
    loading,
    handleVote,
  }
}
