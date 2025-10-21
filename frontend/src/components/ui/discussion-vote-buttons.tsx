import { useState, useCallback, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useVotingSync } from '@/contexts/voting-sync-context'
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
  const { getVoteState, handleVote, loadUserVote, updateVoteState } = useVotingSync()
  const { isSignedIn } = useAuthSafe()
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)
  const [flash, setFlash] = useState('')
  const lastClickTime = useRef(0)

  // Get current vote state from global context
  const voteState = getVoteState(discussionId, 'discussion')
  const { upvotes, downvotes, userVote, loading } = voteState

  // Initialize vote state if not already set
  useEffect(() => {
    if (!voteState.upvotes && !voteState.downvotes && initialUpvotes >= 0 && initialDownvotes >= 0) {
      updateVoteState(discussionId, 'discussion', {
        upvotes: initialUpvotes,
        downvotes: initialDownvotes,
        userVote: null,
        loading: false
      });
    }
  }, [discussionId, initialUpvotes, initialDownvotes, voteState, updateVoteState]);

  // Load user's vote status when component mounts or user signs in
  useEffect(() => {
    if (isSignedIn) {
      loadUserVote(discussionId, 'discussion');
    }
  }, [isSignedIn, discussionId, loadUserVote]);
  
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
    
    // Update parent component immediately for optimistic UI
    const currentState = getVoteState(discussionId, 'discussion');
    let newUpvotes = currentState.upvotes;
    let newDownvotes = currentState.downvotes;

    if (voteType === 'upvote') {
      if (currentState.userVote === 'upvote') {
        newUpvotes = currentState.upvotes - 1;
      } else if (currentState.userVote === 'downvote') {
        newUpvotes = currentState.upvotes + 1;
        newDownvotes = Math.max(0, currentState.downvotes - 1);
      } else {
        newUpvotes = currentState.upvotes + 1;
      }
    } else {
      if (currentState.userVote === 'downvote') {
        newDownvotes = currentState.downvotes - 1;
      } else if (currentState.userVote === 'upvote') {
        newDownvotes = currentState.downvotes + 1;
        newUpvotes = Math.max(0, currentState.upvotes - 1);
      } else {
        newDownvotes = currentState.downvotes + 1;
      }
    }

    onVoteUpdate({ upvotes: newUpvotes, downvotes: newDownvotes });
    
    const success = await handleVote(discussionId, 'discussion', voteType)
    if (success) {
      // Update parent with final server state
      const finalState = getVoteState(discussionId, 'discussion');
      onVoteUpdate({ upvotes: finalState.upvotes, downvotes: finalState.downvotes });
    }
  }, [isSignedIn, handleVote, onVoteUpdate, loading, discussionId, getVoteState])
  
  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          disabled={loading || isProcessing}
          onClick={() => handleVoteClick('upvote')}
          animate={{ 
            color: flash === 'up' ? '#22c55e' : '#000',
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
          className={`font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none ${loading || isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
          style={{ background: 'none' }}
        >
          ↑ {upvotes}
        </motion.button>
        <motion.button
          type="button"
          disabled={loading || isProcessing}
          onClick={() => handleVoteClick('downvote')}
          animate={{ 
            color: flash === 'down' ? '#ef4444' : '#000',
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
          className={`font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none ${loading || isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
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
