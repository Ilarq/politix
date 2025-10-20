import { useState, useEffect } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import { generateApiUserId } from '@/lib/user-id-manager'
import toast from 'react-hot-toast'

export function useUserReplyVote(replyId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, userId } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [userVote, setUserVote] = useState<'upvote' | 'downvote' | null>(null)
  const [loading, setLoading] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)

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
      const idToUse = generateApiUserId(userId, isSignedIn);
      if (!idToUse) {
        setUserVote(null);
        return;
      }

      const response = await fetch(`/api/discussions/user-replies/${replyId}/vote?userId=${idToUse}`)
      if (response.ok) {
        const data = await response.json()
        setUserVote(data.userVote)
      } else {
        setUserVote(null)
      }
    } catch (error) {
      console.error('Error loading user vote:', error)
      setUserVote(null)
    }
  }

  const handleVote = async (voteType: 'upvote' | 'downvote') => {
    if (!isSignedIn) {
      toast.error('Please sign in to vote')
      return null
    }

    // Prevent multiple simultaneous vote requests
    if (loading || isProcessing) {
      console.log('Vote already in progress, ignoring click');
      return null;
    }

    // Store original values for rollback on error
    const previousUpvotes = upvotes
    const previousDownvotes = downvotes
    const previousUserVote = userVote

    // Determine if this is a toggle-off case
    const isToggleOff = previousUserVote === voteType
    
    if (!isToggleOff) {
      // Only calculate optimistic updates for new votes and vote switches
      let optimisticUpvotes = upvotes
      let optimisticDownvotes = downvotes
      let optimisticUserVote: 'upvote' | 'downvote' | null = voteType

      if (previousUserVote) {
        // Switch vote type
        if (voteType === 'upvote') {
          // Switching from downvote to upvote
          optimisticUpvotes = upvotes + 1
          optimisticDownvotes = Math.max(0, downvotes - 1)
        } else {
          // Switching from upvote to downvote
          optimisticDownvotes = downvotes + 1
          optimisticUpvotes = Math.max(0, upvotes - 1)
        }
      } else {
        // New vote
        if (voteType === 'upvote') {
          optimisticUpvotes = upvotes + 1
        } else {
          optimisticDownvotes = downvotes + 1
        }
      }

      // Apply optimistic update immediately for better UX
      setUpvotes(optimisticUpvotes)
      setDownvotes(optimisticDownvotes)
      setUserVote(optimisticUserVote)
    }

    setIsProcessing(true)
    setLoading(true)
    try {
      // Use centralized user ID manager for consistent user identification
      const currentUserId = generateApiUserId(userId, isSignedIn);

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
      
      // Update with server response (always use server's truth)
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      
      // Update user's vote status based on server response
      if (data.message.includes('removed')) {
        setUserVote(null)
      } else if (data.message.includes('updated')) {
        setUserVote(voteType)
      } else if (data.message.includes('recorded')) {
        setUserVote(voteType)
      } else {
        // Fallback: check if userVote is provided in response
        setUserVote(data.userVote || null)
      }
      
      toast.success(data.message)
      
      // Dispatch custom event to notify other components of vote update
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('voteUpdated', { 
          detail: { 
            entityId: replyId, 
            entityType: 'reply',
            voteType,
            upvotes: data.upvotes,
            downvotes: data.downvotes
          } 
        }));
      }
      
      // Return updated vote counts from server
      return { 
        upvotes: data.upvotes, 
        downvotes: data.downvotes 
      }
    } catch (error) {
      console.error('Error voting on reply:', error)
      
      // Revert to previous state on error (only if we used optimistic updates)
      if (!isToggleOff) {
        setUpvotes(previousUpvotes)
        setDownvotes(previousDownvotes)
        setUserVote(previousUserVote)
      }
      
      toast.error('Failed to vote. Please try again.')
      return null
    } finally {
      setLoading(false)
      setIsProcessing(false)
    }
  }

  return {
    upvotes,
    downvotes,
    userVote,
    loading,
    isProcessing,
    handleVote,
  }
}
