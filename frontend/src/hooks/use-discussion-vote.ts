import { useState, useEffect } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import { generateApiUserId } from '@/lib/user-id-manager'
import toast from 'react-hot-toast'

export function useDiscussionVote(discussionId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, getToken } = useAuthSafe()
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
    loadUserVote();
  }, [isSignedIn, discussionId])

  const loadUserVote = async () => {
    try {
      const idToUse = generateApiUserId(null, isSignedIn);
      if (!idToUse) {
        setUserVote(null);
        return;
      }

      const response = await fetch(`/api/discussions/user/${discussionId}/vote?userId=${idToUse}&t=${Date.now()}`)
      if (response.ok) {
        const data = await response.json()
        setUserVote(data.userVote)
      } else {
        // If the endpoint doesn't exist or fails, set userVote to null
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

    // Prevent multiple simultaneous vote requests - set processing state immediately
    if (loading || isProcessing) {
      console.log('Vote already in progress, ignoring click');
      return null;
    }

    // Set processing state immediately to prevent race conditions
    setIsProcessing(true)
    setLoading(true)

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

    try {
      const token = await getToken()
      
      // Use centralized user ID manager for consistent user identification
      const userId = generateApiUserId(null, isSignedIn);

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
      
      // Update with server response (always use server's truth)
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      
      // Update user's vote status based on server response
      if (data.message && data.message.includes('removed')) {
        setUserVote(null)
      } else if (data.message && data.message.includes('updated')) {
        setUserVote(voteType)
      } else if (data.message && data.message.includes('recorded')) {
        setUserVote(voteType)
      } else {
        // Fallback: check if userVote is provided in response
        setUserVote(data.userVote || null)
      }
      
      toast.success(data.message || (voteType === 'upvote' ? 'Discussion upvoted!' : 'Discussion downvoted!'))
      
      // Dispatch custom event to notify other components of vote update
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('voteUpdated', { 
          detail: { 
            entityId: discussionId, 
            entityType: 'discussion',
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
      console.error('Error voting on discussion:', error)
      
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
