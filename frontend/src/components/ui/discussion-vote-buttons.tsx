import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useDiscussionVote } from '@/hooks/use-discussion-vote'
import { useAuthSafe } from '@/hooks/use-auth-safe'
import { SignInPrompt } from '@/components/ui/signin-prompt'

export function DiscussionVoteButtons({ 
  discussionId, 
  initialUpvotes, 
  initialDownvotes, 
  onVoteUpdate 
}: { 
  discussionId: string, 
  initialUpvotes: number, 
  initialDownvotes: number, 
  onVoteUpdate: (newCounts: { upvotes: number, downvotes: number }) => void 
}) {
  const { upvotes, downvotes, userVote, loading, handleVote } = useDiscussionVote(discussionId, initialUpvotes, initialDownvotes)
  const { isSignedIn } = useAuthSafe()
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)
  const [flash, setFlash] = useState('')
  
  const handleVoteClick = useCallback(async (voteType: 'upvote' | 'downvote') => {
    if (!isSignedIn) {
      setShowSignInPrompt(true)
      return
    }
    
    // Immediate visual feedback
    setFlash(voteType === 'upvote' ? 'up' : 'down')
    setTimeout(() => setFlash(''), 200)
    
    const newCounts = await handleVote(voteType)
    if (newCounts) {
      onVoteUpdate(newCounts)
    }
  }, [isSignedIn, handleVote, onVoteUpdate])
  
  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick('upvote')}
          animate={{ 
            color: flash === 'up' ? '#22c55e' : '#000',
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
          className="font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none"
          style={{ background: 'none' }}
        >
          ↑ {upvotes}
        </motion.button>
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick('downvote')}
          animate={{ 
            color: flash === 'down' ? '#ef4444' : '#000',
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
          className="font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none"
          style={{ background: 'none' }}
        >
          ↓ {downvotes}
        </motion.button>
      </div>
      
      <SignInPrompt 
        action="vote"
        isOpen={showSignInPrompt}
        onClose={() => setShowSignInPrompt(false)}
      />
    </>
  )
}
