import { useState, useCallback, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useVotingSync } from '@/contexts/voting-sync-context'
import { useAuthNotification } from '@/hooks/use-auth-notification'

export function DiscussionVoteButtons({ 
  discussionId, 
  initialUpvotes, 
  initialDownvotes, 
  onVoteUpdate,
  entityType = 'discussion' // Allow entity type to be passed in
}: { 
  discussionId: string, 
  initialUpvotes: number, 
  initialDownvotes: number, 
  onVoteUpdate: (newCounts: { upvotes: number, downvotes: number }) => void,
  entityType?: string // Support both 'discussion' and 'user-question'
}) {
  const { getVoteState, handleVote, loadUserVote, updateVoteState } = useVotingSync()
  const { handleAuthAction } = useAuthNotification()
  const [flash, setFlash] = useState('')
  const lastClickTime = useRef(0)

  // Use local state initialized from props (for seeded votes)
  const [localUpvotes, setLocalUpvotes] = useState(initialUpvotes);
  const [localDownvotes, setLocalDownvotes] = useState(initialDownvotes);

  // Get current vote state from global context - use correct entity type
  const voteState = getVoteState(discussionId, entityType)
  const { userVote, loading } = voteState;

  // Track if we've fetched fresh votes to avoid overwriting with stale initial values
  const hasFetchedFreshVotes = useRef(false);
  const lastDiscussionId = useRef<string | null>(null);

  // Reset the fetch flag when discussion ID changes
  useEffect(() => {
    if (lastDiscussionId.current !== discussionId) {
      hasFetchedFreshVotes.current = false;
      lastDiscussionId.current = discussionId;
    }
  }, [discussionId]);

  // Sync local state with initial values when they change, but only if we haven't fetched fresh votes yet
  // This prevents overwriting correct values with stale initial props
  useEffect(() => {
    // Only sync if we haven't fetched fresh votes yet
    // CRITICAL: Don't sync if initial values are 0-0, as this might be stale data from API
    // Wait for fresh fetch to complete before using initial values
    if (initialUpvotes >= 0 && initialDownvotes >= 0 && !hasFetchedFreshVotes.current) {
      // If initial values are 0-0, don't sync them - wait for fresh fetch
      // This prevents stale 0-0 values from overwriting correct vote counts
      if (initialUpvotes === 0 && initialDownvotes === 0) {
        // Don't sync 0-0 values - let fresh fetch handle it
        return;
      }
      
      setLocalUpvotes(initialUpvotes);
      setLocalDownvotes(initialDownvotes);
      // Also update global state - use correct entity type
      updateVoteState(discussionId, entityType, {
        upvotes: initialUpvotes,
        downvotes: initialDownvotes,
        userVote: voteState.userVote || null, // Preserve user vote if exists
        loading: false
      });
    }
  }, [discussionId, initialUpvotes, initialDownvotes, updateVoteState, voteState.userVote, entityType]);

  // Also sync from global state if it gets updated (e.g., from voting)
  // This is important to catch updates from handleVote API responses
  useEffect(() => {
    if (voteState.upvotes !== undefined && voteState.downvotes !== undefined) {
      // Only update if values actually changed (avoid unnecessary re-renders)
      if (voteState.upvotes !== localUpvotes || voteState.downvotes !== localDownvotes) {
        setLocalUpvotes(voteState.upvotes);
        setLocalDownvotes(voteState.downvotes);
        // Also notify parent of the update
        onVoteUpdate({ upvotes: voteState.upvotes, downvotes: voteState.downvotes });
      }
    }
  }, [voteState.upvotes, voteState.downvotes, localUpvotes, localDownvotes, onVoteUpdate]);

  // Use local state for display (this ensures seeded votes show immediately)
  const upvotes = localUpvotes;
  const downvotes = localDownvotes;

  // Fetch fresh votes function
  const fetchFreshVotes = useCallback(async () => {
    try {
      const response = await fetch(`/api/discussions/user/${discussionId}/vote?t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        if (data.upvotes !== undefined || data.downvotes !== undefined) {
          const freshUpvotes = data.upvotes ?? 0;
          const freshDownvotes = data.downvotes ?? 0;
          
          // Mark that we've fetched fresh votes to prevent overwriting with stale initial values
          hasFetchedFreshVotes.current = true;
          
          setLocalUpvotes(freshUpvotes);
          setLocalDownvotes(freshDownvotes);
          updateVoteState(discussionId, entityType, {
            upvotes: freshUpvotes,
            downvotes: freshDownvotes,
            userVote: data.userVote || null,
            loading: false
          });
          onVoteUpdate({ upvotes: freshUpvotes, downvotes: freshDownvotes });
        }
      }
    } catch (error) {
      // Fallback to initial values if fetch fails, but don't mark as fetched
      // so we can try again if initial values update
    }
  }, [discussionId, updateVoteState, onVoteUpdate, entityType]);

  // Load user's vote status and fresh vote counts when component mounts or user signs in
  useEffect(() => {
    // Always fetch fresh votes immediately when component mounts
    fetchFreshVotes();
    loadUserVote(discussionId, entityType);
  }, [discussionId, loadUserVote, fetchFreshVotes, entityType]);

  // Refresh votes when page becomes visible (user navigates back) or on focus
  useEffect(() => {
    // Fetch immediately on mount and when discussionId changes
    fetchFreshVotes();
    
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // Refresh votes when page becomes visible
        fetchFreshVotes();
      }
    };

    const handleFocus = () => {
      // Also refresh when window regains focus (user navigates back)
      fetchFreshVotes();
    };

    // Use popstate to detect browser back/forward navigation
    const handlePopState = () => {
      setTimeout(() => {
        fetchFreshVotes();
      }, 100);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('popstate', handlePopState);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('popstate', handlePopState);
    };
  }, [fetchFreshVotes]);
  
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
    
    // Update parent component immediately for optimistic UI
    // Use local state for calculations
    let newUpvotes = localUpvotes;
    let newDownvotes = localDownvotes;

    if (voteType === 'upvote') {
      if (userVote === 'upvote') {
        newUpvotes = localUpvotes - 1;
      } else if (userVote === 'downvote') {
        newUpvotes = localUpvotes + 1;
        newDownvotes = Math.max(0, localDownvotes - 1);
      } else {
        newUpvotes = localUpvotes + 1;
      }
    } else {
      if (userVote === 'downvote') {
        newDownvotes = localDownvotes - 1;
      } else if (userVote === 'upvote') {
        newDownvotes = localDownvotes + 1;
        newUpvotes = Math.max(0, localUpvotes - 1);
      } else {
        newDownvotes = localDownvotes + 1;
      }
    }

    // Store previous values for rollback
    const prevUpvotes = localUpvotes;
    const prevDownvotes = localDownvotes;
    
    // Update local state immediately for optimistic UI
    setLocalUpvotes(newUpvotes);
    setLocalDownvotes(newDownvotes);
    onVoteUpdate({ upvotes: newUpvotes, downvotes: newDownvotes });
    
    try {
      const success = await handleVote(discussionId, entityType, voteType)
      if (!success) {
        // Revert on failure
        setLocalUpvotes(prevUpvotes);
        setLocalDownvotes(prevDownvotes);
        onVoteUpdate({ upvotes: prevUpvotes, downvotes: prevDownvotes });
      }
      // If successful, the useEffect hook above will automatically sync local state
      // with the updated global state from the API response (which includes seeded + user votes)
    } catch (error) {
      // Revert on error
      setLocalUpvotes(prevUpvotes);
      setLocalDownvotes(prevDownvotes);
      onVoteUpdate({ upvotes: prevUpvotes, downvotes: prevDownvotes });
    }
  }, [handleAuthAction, handleVote, onVoteUpdate, loading, discussionId, userVote, localUpvotes, localDownvotes])
  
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
          className={`font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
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
          className={`font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
          style={{ background: 'none' }}
        >
          ↓ {downvotes}
        </motion.button>
      </div>
    </>
  )
}
