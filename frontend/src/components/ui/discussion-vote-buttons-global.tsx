import { useState, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { useGlobalVote } from '@/hooks/use-global-vote'
import { useAuthNotification } from '@/hooks/use-auth-notification'
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons'

const MotionVoteUpIcon = motion.create(VoteUpIcon)
const MotionVoteDownIcon = motion.create(VoteDownIcon)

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
  const { upvotes, downvotes, isUpvoted, isDownvoted, loading, handleVote } = useGlobalVote({
    entityId: discussionId,
    entityType: 'discussion',
    initialUpvotes,
    initialDownvotes,
  })
  
  const { handleAuthAction } = useAuthNotification()
  const [flash, setFlash] = useState('')
  const lastClickTime = useRef(0)
  
  const handleVoteClick = useCallback(async (voteType: 'upvote' | 'downvote') => {
    const canProceed = handleAuthAction('vote', () => {
      // This will only run if user is signed in
    })
    
    if (!canProceed) {
      return
    }
    
    // Prevent multiple simultaneous vote requests
    if (loading) {
      return
    }
    
    // Debounce rapid clicks (prevent clicking faster than 1000ms)
    const now = Date.now()
    if (now - lastClickTime.current < 1000) {
      return
    }
    lastClickTime.current = now
    
    // Immediate visual feedback
    setFlash(voteType === 'upvote' ? 'up' : 'down')
    setTimeout(() => setFlash(''), 200)
    
    const success = await handleVote(voteType)
    if (success) {
      // Notify parent component of the update
      onVoteUpdate({ upvotes, downvotes })
    }
  }, [handleAuthAction, loading, handleVote, onVoteUpdate, upvotes, downvotes])
  
  return (
    <>
      <div className="flex items-center gap-1">
        {/* Upvote Button */}
            <motion.button
              onClick={() => handleVoteClick('upvote')}
              disabled={loading}
              className={`
                flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring
                ${isUpvoted ? 'text-green-600 dark:text-green-500' : 'text-gray-600 hover:text-green-600 dark:text-muted-foreground dark:hover:text-green-500'}
                ${loading ? 'cursor-not-allowed opacity-50' : ''}
              `}
          whileHover={{ scale: loading ? 1 : 1.05 }}
          whileTap={{ scale: loading ? 1 : 0.95 }}
        >
          <MotionVoteUpIcon
            className="h-3.5 w-3.5 shrink-0"
            animate={flash === 'up' ? { rotate: [0, -10, 10, 0] } : {}}
            transition={{ duration: 0.2 }}
          />
          <span className="min-w-[1.25rem] text-xs font-medium tabular-nums">{upvotes}</span>
        </motion.button>
        
        {/* Downvote Button */}
            <motion.button
              onClick={() => handleVoteClick('downvote')}
              disabled={loading}
              className={`
                flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring
                ${isDownvoted ? 'text-red-600 dark:text-red-500' : 'text-gray-600 hover:text-red-600 dark:text-muted-foreground dark:hover:text-red-500'}
                ${loading ? 'cursor-not-allowed opacity-50' : ''}
              `}
          whileHover={{ scale: loading ? 1 : 1.05 }}
          whileTap={{ scale: loading ? 1 : 0.95 }}
        >
          <MotionVoteDownIcon
            className="h-3.5 w-3.5 shrink-0"
            animate={flash === 'down' ? { rotate: [0, 10, -10, 0] } : {}}
            transition={{ duration: 0.2 }}
          />
          <span className="min-w-[1.25rem] text-xs font-medium tabular-nums">{downvotes}</span>
        </motion.button>
      </div>
    </>
  )
}
