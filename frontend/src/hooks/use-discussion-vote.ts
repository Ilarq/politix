import { useState, useEffect } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import toast from 'react-hot-toast'

export function useDiscussionVote(discussionId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, getToken } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [userVote, setUserVote] = useState<'upvote' | 'downvote' | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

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
      const token = await getToken()
      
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

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }

      if (token) {
        headers['Authorization'] = `Bearer ${token}`
      }

      const response = await fetch(`/api/discussions/user/${discussionId}/vote`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ voteType, userId }),
      })
      
      if (!response.ok) {
        throw new Error('Failed to vote')
      }
      
      const data = await response.json()
      
      // Update with server response (in case of discrepancies)
      setUpvotes(data.upvotes ?? newUpvotes)
      setDownvotes(data.downvotes ?? newDownvotes)
      
      // Update user's vote status
      if (data.message && data.message.includes('removed')) {
        setUserVote(null)
      } else {
        setUserVote(voteType)
      }
      
      toast.success(data.message || (voteType === 'upvote' ? 'Discussion upvoted!' : 'Discussion downvoted!'))
      
      // Return updated vote counts from server
      return { 
        upvotes: data.upvotes ?? newUpvotes, 
        downvotes: data.downvotes ?? newDownvotes 
      }
    } catch (error) {
      console.error('Error voting on discussion:', error)
      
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
