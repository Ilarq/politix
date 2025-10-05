import { useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import toast from 'react-hot-toast'

export function useCommentVote(commentId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, getToken } = useAuth()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)

  const handleVote = async (value: number) => {
    setLoading(true)
    try {
      // Get token only if user is signed in
      let token = null;
      if (isSignedIn) {
        try {
          token = await getToken();
        } catch (tokenError) {
          console.warn('Failed to get token:', tokenError);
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

      // Generate a consistent anonymous user ID if not signed in
      let userId = 'anonymous-user';
      if (!isSignedIn && typeof window !== 'undefined') {
        // Try to get or create a consistent anonymous user ID
        let anonymousId = localStorage.getItem('politix_anonymous_id');
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          localStorage.setItem('politix_anonymous_id', anonymousId);
        }
        userId = anonymousId;
      }

      const response = await fetch(`/api/comments/${commentId}/votes`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ value, userId }),
      })
      if (!response.ok) throw new Error('Failed to vote')
      const data = await response.json()
      console.log('Comment vote API response:', data)
      console.log('Comment vote API response upvotes:', data.upvotes)
      console.log('Comment vote API response downvotes:', data.downvotes)
      console.log('Setting upvotes to:', data.upvotes)
      console.log('Setting downvotes to:', data.downvotes)
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      return { upvotes: data.upvotes, downvotes: data.downvotes }
    } catch (error) {
      console.error('Error voting on comment:', error)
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