import { useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import toast from 'react-hot-toast'

interface UseVoteProps {
  initialUpvotes: number
  initialDownvotes: number
  postId: string
}

export function useVote({ initialUpvotes, initialDownvotes, postId }: UseVoteProps) {
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [isVoting, setIsVoting] = useState(false)
  const { getToken } = useAuth()

  const handleVote = async (type: 'up' | 'down') => {
    try {
      setIsVoting(true)
      const token = await getToken()

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/votes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          postId,
          value: type === 'up' ? 1 : -1,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to vote')
      }

      const data = await response.json()
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      toast.success('Vote recorded!')
    } catch (error) {
      toast.error('Failed to record vote')
      console.error('Vote error:', error)
    } finally {
      setIsVoting(false)
    }
  }

  return {
    upvotes,
    downvotes,
    isVoting,
    handleVote,
  }
} 