import { useState, useEffect } from 'react'
import { useAuth } from '@clerk/nextjs'
import toast from 'react-hot-toast'

interface UseVoteProps {
  postId: string
  initialUpvotes: number
  initialDownvotes: number
}

export function useVote({ postId, initialUpvotes, initialDownvotes }: UseVoteProps) {
  const { isSignedIn, getToken } = useAuth()
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)

  // Sync local state with props
  useEffect(() => {
    setUpvotes(initialUpvotes)
    setDownvotes(initialDownvotes)
  }, [initialUpvotes, initialDownvotes])

  const handleVote = async (value: number) => {
    if (!isSignedIn) {
      toast.error('Please sign in to vote')
      return null
    }

    setLoading(true)
    try {
      const token = await getToken()
      const response = await fetch('/api/vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          postId,
          value,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to vote')
      }

      const data = await response.json()
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      return data
    } catch (error) {
      console.error('Error voting:', error)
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