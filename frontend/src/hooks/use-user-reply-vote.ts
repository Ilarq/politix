import { useState, useEffect } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import { generateApiUserId } from '@/lib/user-id-manager'
import toast from 'react-hot-toast'

export function useUserReplyVote(replyId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, userId, isLoaded } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [userVote, setUserVote] = useState<'upvote' | 'downvote' | null>(null)

  useEffect(() => {
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

  // Load user's current vote status after Clerk hydrates (same id as POST)
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;
    loadUserVote();
  }, [isLoaded, isSignedIn, userId, replyId])

  const loadUserVote = async () => {
    try {
      if (!isLoaded) return;
      const idToUse = generateApiUserId(userId, isSignedIn);
      if (!idToUse) {
        setUserVote(null);
        return;
      }

      const response = await fetch(`/api/user-reply-votes/${replyId}?userId=${idToUse}`)
      if (response.ok) {
        const data = await response.json()
        setUserVote(data.userVote)
      } else if (response.status === 404) {
        // 404 is expected if reply doesn't exist or user hasn't voted - silently handle
        setUserVote(null)
      } else {
        setUserVote(null)
      }
    } catch (error) {
      // Silently handle errors - user just hasn't voted yet
      setUserVote(null)
    }
  }

  const handleVote = async (voteType: 'upvote' | 'downvote') => {
    if (!isSignedIn) {
      toast.error('Please sign in to vote')
      return null
    }

    const previousUpvotes = upvotes
    const previousDownvotes = downvotes
    const previousUserVote = userVote

    const isToggleOff = previousUserVote === voteType

    if (isToggleOff) {
      const optimisticUpvotes =
        voteType === 'upvote' ? Math.max(0, upvotes - 1) : upvotes
      const optimisticDownvotes =
        voteType === 'downvote' ? Math.max(0, downvotes - 1) : downvotes
      setUpvotes(optimisticUpvotes)
      setDownvotes(optimisticDownvotes)
      setUserVote(null)
    } else {
      let optimisticUpvotes = upvotes
      let optimisticDownvotes = downvotes
      const optimisticUserVote: 'upvote' | 'downvote' | null = voteType

      if (previousUserVote) {
        if (voteType === 'upvote') {
          optimisticUpvotes = upvotes + 1
          optimisticDownvotes = Math.max(0, downvotes - 1)
        } else {
          optimisticDownvotes = downvotes + 1
          optimisticUpvotes = Math.max(0, upvotes - 1)
        }
      } else {
        if (voteType === 'upvote') {
          optimisticUpvotes = upvotes + 1
        } else {
          optimisticDownvotes = downvotes + 1
        }
      }

      setUpvotes(optimisticUpvotes)
      setDownvotes(optimisticDownvotes)
      setUserVote(optimisticUserVote)
    }
    try {
      // Use centralized user ID manager for consistent user identification
      const currentUserId = generateApiUserId(userId, isSignedIn);

      const response = await fetch(`/api/user-reply-votes/${replyId}`, {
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
      if (data.message?.includes('removed')) {
        setUserVote(null)
      } else if (data.message?.includes('updated')) {
        setUserVote(voteType)
      } else if (data.message?.includes('recorded')) {
        setUserVote(voteType)
      } else {
        // Fallback: check if userVote is provided in response
        setUserVote(data.userVote || null)
      }
      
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
      setUpvotes(previousUpvotes)
      setDownvotes(previousDownvotes)
      setUserVote(previousUserVote)

      toast.error('Failed to vote. Please try again.')
      return null
    }
  }

  return {
    upvotes,
    downvotes,
    userVote,
    handleVote,
  }
}
