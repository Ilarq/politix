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
    // Optimistic update - immediately update UI
    const previousUpvotes = upvotes
    const previousDownvotes = downvotes

    // Calculate optimistic vote counts
    let newUpvotes = upvotes
    let newDownvotes = downvotes

    if (value === 1) {
      // Upvote
      if (previousDownvotes > 0) {
        newDownvotes = Math.max(0, previousDownvotes - 1)
      }
      newUpvotes = previousUpvotes + 1
    } else if (value === -1) {
      // Downvote
      if (previousUpvotes > 0) {
        newUpvotes = Math.max(0, previousUpvotes - 1)
      }
      newDownvotes = previousDownvotes + 1
    } else {
      // Remove vote (value === 0)
      if (previousUpvotes > 0) {
        newUpvotes = Math.max(0, previousUpvotes - 1)
      }
      if (previousDownvotes > 0) {
        newDownvotes = Math.max(0, previousDownvotes - 1)
      }
    }

    // Apply optimistic update immediately
    setUpvotes(newUpvotes)
    setDownvotes(newDownvotes)
    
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

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Add authorization header if user is signed in
      if (isSignedIn) {
        try {
          const token = await getToken();
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
          }
        } catch (tokenError) {
          // Continue without token
        }
      }

      const requestBody = { commentId, voteValue: value, userId };

      const response = await fetch('/api/comment-votes', {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      })
      
      if (!response.ok) {
        throw new Error(`Failed to vote: ${response.status}`)
      }
      
      const data = await response.json()
      
      // Update with server response (in case of discrepancies)
      setUpvotes(data.upvotes ?? newUpvotes)
      setDownvotes(data.downvotes ?? newDownvotes)
      
      // Return updated vote counts from server
      const result = { 
        upvotes: data.upvotes ?? newUpvotes, 
        downvotes: data.downvotes ?? newDownvotes 
      };
      return result;
    } catch (error) {
      console.error('Vote error:', error);
      
      // Revert optimistic update on error
      setUpvotes(previousUpvotes)
      setDownvotes(previousDownvotes)
      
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