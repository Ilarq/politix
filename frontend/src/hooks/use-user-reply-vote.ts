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

    // Optimistic update - immediately update UI
    const previousUpvotes = upvotes
    const previousDownvotes = downvotes
    const previousUserVote = userVote

    // Calculate optimistic vote counts
    let newUpvotes = upvotes
    let newDownvotes = downvotes
    let newUserVote: 'upvote' | 'downvote' | null = voteType

    if (previousUserVote === voteType) {
      // Toggle off - remove vote
      if (voteType === 'upvote') {
        newUpvotes = Math.max(0, upvotes - 1)
      } else {
        newDownvotes = Math.max(0, downvotes - 1)
      }
      newUserVote = null
    } else if (previousUserVote) {
      // Switch vote type
      if (voteType === 'upvote') {
        newUpvotes = upvotes + 1
        newDownvotes = Math.max(0, downvotes - 1)
      } else {
        newDownvotes = downvotes + 1
        newUpvotes = Math.max(0, upvotes - 1)
      }
    } else {
      // New vote
      if (voteType === 'upvote') {
        newUpvotes = upvotes + 1
      } else {
        newDownvotes = downvotes + 1
      }
    }

    // Apply optimistic update immediately
    setUpvotes(newUpvotes)
    setDownvotes(newDownvotes)
    setUserVote(newUserVote)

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
      
      // Update with server response (in case of discrepancies)
      setUpvotes(data.upvotes ?? newUpvotes)
      setDownvotes(data.downvotes ?? newDownvotes)
      
      // Update user's vote status
      if (data.message.includes('removed')) {
        setUserVote(null)
      } else {
        setUserVote(voteType)
      }
      
      toast.success(data.message)
      
      // Return updated vote counts from server
      return { 
        upvotes: data.upvotes ?? newUpvotes, 
        downvotes: data.downvotes ?? newDownvotes 
      }
    } catch (error) {
      console.error('Error voting on reply:', error)
      
      // Revert optimistic update on error
      setUpvotes(previousUpvotes)
      setDownvotes(previousDownvotes)
      setUserVote(previousUserVote)
      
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
