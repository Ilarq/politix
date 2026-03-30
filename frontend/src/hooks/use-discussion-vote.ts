import { useState, useEffect } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import { generateApiUserId } from '@/lib/user-id-manager'
import toast from 'react-hot-toast'

export function useDiscussionVote(discussionId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, userId: clerkUserId, isLoaded, getToken } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [userVote, setUserVote] = useState<'upvote' | 'downvote' | null>(null)

  useEffect(() => {
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

  // Load user's current vote status (re-run when Clerk hydrates so userVote matches DB)
  useEffect(() => {
    if (!isLoaded) return;
    loadUserVote();
  }, [isSignedIn, discussionId, isLoaded, clerkUserId])

  const loadUserVote = async () => {
    try {
      if (!isLoaded) return;
      const idToUse = generateApiUserId(clerkUserId ?? null, isSignedIn);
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
      const token = await getToken()
      
      // Use centralized user ID manager — Clerk id when signed in
      const userId = generateApiUserId(clerkUserId ?? null, isSignedIn);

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
