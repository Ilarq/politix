import { useState, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { useGlobalVote } from '@/hooks/use-global-vote'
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
  const { upvotes, downvotes, isUpvoted, isDownvoted, loading, handleVote } = useGlobalVote({
    entityId: discussionId,
    entityType: 'discussion',
    initialUpvotes,
    initialDownvotes,
  })
  
  const { isSignedIn } = useAuthSafe()
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)
  const [flash, setFlash] = useState('')
  const lastClickTime = useRef(0)
  
  const handleVoteClick = useCallback(async (voteType: 'upvote' | 'downvote') => {
    if (!isSignedIn) {
      setShowSignInPrompt(true)
      return
    }
    
    // Prevent multiple simultaneous vote requests
    if (loading) {
      console.log('Vote already in progress, ignoring click');
      return
    }
    
    // Debounce rapid clicks (prevent clicking faster than 1000ms)
    const now = Date.now()
    if (now - lastClickTime.current < 1000) {
      console.log('Vote click debounced - too fast');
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
  }, [isSignedIn, loading, handleVote, onVoteUpdate, upvotes, downvotes])
  
  return (
    <>
      <div className="flex items-center gap-1">
        {/* Upvote Button */}
            <motion.button
              onClick={() => handleVoteClick('upvote')}
              disabled={loading}
              className={`
                flex items-center gap-1 px-3 py-2 rounded-lg border transition-all duration-200 font-medium
                ${isUpvoted 
                  ? 'border-green-300 text-green-700 hover:bg-green-50' 
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-green-300 hover:text-green-600'
                }
                ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                ${flash === 'up' ? 'scale-110 border-green-400 text-green-600' : ''}
              `}
          whileHover={{ scale: loading ? 1 : 1.05 }}
          whileTap={{ scale: loading ? 1 : 0.95 }}
        >
          <motion.svg
            className="w-5 h-5"
            fill="currentColor"
            viewBox="0 0 20 20"
            animate={flash === 'up' ? { rotate: [0, -10, 10, 0] } : {}}
            transition={{ duration: 0.2 }}
          >
            <path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" />
          </motion.svg>
          <span className="font-medium">{upvotes}</span>
        </motion.button>
        
        {/* Downvote Button */}
            <motion.button
              onClick={() => handleVoteClick('downvote')}
              disabled={loading}
              className={`
                flex items-center gap-1 px-3 py-2 rounded-lg border transition-all duration-200 font-medium
                ${isDownvoted 
                  ? 'border-red-300 text-red-700 hover:bg-red-50' 
                  : 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-red-300 hover:text-red-600'
                }
                ${loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                ${flash === 'down' ? 'scale-110 border-red-400 text-red-600' : ''}
              `}
          whileHover={{ scale: loading ? 1 : 1.05 }}
          whileTap={{ scale: loading ? 1 : 0.95 }}
        >
          <motion.svg
            className="w-5 h-5"
            fill="currentColor"
            viewBox="0 0 20 20"
            animate={flash === 'down' ? { rotate: [0, 10, -10, 0] } : {}}
            transition={{ duration: 0.2 }}
          >
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </motion.svg>
          <span className="font-medium">{downvotes}</span>
        </motion.button>
      </div>
      
      {/* Sign In Prompt */}
      {showSignInPrompt && (
      <SignInPrompt
        action="vote"
        isOpen={showSignInPrompt}
        onClose={() => setShowSignInPrompt(false)}
      />
      )}
    </>
  )
}
