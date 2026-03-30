import { useState, useCallback, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useVotingSync } from '@/contexts/voting-sync-context'
import { useAuthNotification } from '@/hooks/use-auth-notification'
import { useAuthSafe } from '@/hooks/use-auth-safe'
import { generateApiUserId } from '@/lib/user-id-manager'
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons'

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
  const { isSignedIn, userId: clerkUserId, isLoaded } = useAuthSafe()
  const [flash, setFlash] = useState('')
  const isVotingRef = useRef(false) // Single in-flight request (no UI freeze — buttons stay enabled)

  // Use local state initialized from props (for seeded votes)
  const [localUpvotes, setLocalUpvotes] = useState(initialUpvotes);
  const [localDownvotes, setLocalDownvotes] = useState(initialDownvotes);

  // Get current vote state from global context - use correct entity type
  const voteState = getVoteState(discussionId, entityType)
  const { userVote } = voteState;

  // Track if we've fetched fresh votes to avoid overwriting with stale initial values
  const hasFetchedFreshVotes = useRef(false);
  const lastDiscussionId = useRef<string | null>(null);
  const isFetchingRef = useRef(false);
  const lastFetchTimeRef = useRef(0);
  
  // Use refs to avoid dependency loops
  const onVoteUpdateRef = useRef(onVoteUpdate);
  const updateVoteStateRef = useRef(updateVoteState);
  
  // Keep refs updated
  useEffect(() => {
    onVoteUpdateRef.current = onVoteUpdate;
    updateVoteStateRef.current = updateVoteState;
  }, [onVoteUpdate, updateVoteState]);

  // Reset the fetch flag when discussion ID changes
  useEffect(() => {
    if (lastDiscussionId.current !== discussionId) {
      hasFetchedFreshVotes.current = false;
      lastDiscussionId.current = discussionId;
      isFetchingRef.current = false;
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
      updateVoteStateRef.current(discussionId, entityType, {
        upvotes: initialUpvotes,
        downvotes: initialDownvotes,
        userVote: voteState.userVote || null, // Preserve user vote if exists
        loading: false
      });
    }
  }, [discussionId, initialUpvotes, initialDownvotes, voteState.userVote, entityType]);

  // Also sync from global state if it gets updated (e.g., from voting)
  // This is important to catch updates from handleVote API responses
  useEffect(() => {
    if (voteState.upvotes !== undefined && voteState.downvotes !== undefined) {
      // Only update if values actually changed (avoid unnecessary re-renders)
      if (voteState.upvotes !== localUpvotes || voteState.downvotes !== localDownvotes) {
        setLocalUpvotes(voteState.upvotes);
        setLocalDownvotes(voteState.downvotes);
        // Also notify parent of the update using ref to avoid dependency loops
        onVoteUpdateRef.current({ upvotes: voteState.upvotes, downvotes: voteState.downvotes });
      }
    }
  }, [voteState.upvotes, voteState.downvotes, localUpvotes, localDownvotes]);

  // Use local state for display (this ensures seeded votes show immediately)
  const upvotes = localUpvotes;
  const downvotes = localDownvotes;

  // Fetch fresh votes function - use refs to avoid dependency loops
  const fetchFreshVotes = useCallback(async () => {
    if (!isLoaded) {
      return;
    }
    // Prevent duplicate simultaneous requests
    if (isFetchingRef.current) {
      return;
    }
    
    // Debounce: Don't fetch if we just fetched in the last 500ms
    const now = Date.now();
    if (now - lastFetchTimeRef.current < 500) {
      return;
    }
    
    isFetchingRef.current = true;
    lastFetchTimeRef.current = now;
    
    try {
      // Must pass Clerk user id when signed in — DB rows are keyed by it
      const userId = generateApiUserId(clerkUserId ?? null, isSignedIn);
      const userIdParam = userId ? `&userId=${encodeURIComponent(userId)}` : '';
      
      const response = await fetch(`/api/discussions/user/${discussionId}/vote?t=${Date.now()}${userIdParam}`);
      if (response.ok) {
        const data = await response.json();
        if (data.upvotes !== undefined || data.downvotes !== undefined) {
          const freshUpvotes = data.upvotes ?? 0;
          const freshDownvotes = data.downvotes ?? 0;
          
          // Mark that we've fetched fresh votes to prevent overwriting with stale initial values
          hasFetchedFreshVotes.current = true;
          
          setLocalUpvotes(freshUpvotes);
          setLocalDownvotes(freshDownvotes);
          // IMPORTANT: Always set userVote from API response, even if it's null
          // This ensures the vote state is properly synced
          updateVoteStateRef.current(discussionId, entityType, {
            upvotes: freshUpvotes,
            downvotes: freshDownvotes,
            userVote: data.userVote || null, // Explicitly set userVote from API
            loading: false
          });
          onVoteUpdateRef.current({ upvotes: freshUpvotes, downvotes: freshDownvotes });
        }
      }
    } catch (error) {
      // Fallback to initial values if fetch fails, but don't mark as fetched
      // so we can try again if initial values update
    } finally {
      isFetchingRef.current = false;
    }
  }, [discussionId, entityType, isLoaded, clerkUserId, isSignedIn]);

  // Load user's vote status and fresh vote counts when component mounts or discussionId changes
  useEffect(() => {
    // Reset the fetched flag when discussionId changes
    hasFetchedFreshVotes.current = false;
    
    // Fetch fresh votes (which includes userVote) - this is the primary source
    const loadVotes = async () => {
      if (!hasFetchedFreshVotes.current) {
        await fetchFreshVotes();
      }
      // Also call loadUserVote as a backup to ensure userVote is set
      // But fetchFreshVotes should already have it, so this is just a safety net
      await loadUserVote(discussionId, entityType);
    };
    
    loadVotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discussionId, entityType, isLoaded, clerkUserId, isSignedIn]); // Re-fetch when auth hydrates so userVote matches DB

  // Store fetchFreshVotes in a ref so event listeners always use the latest version
  const fetchFreshVotesRef = useRef(fetchFreshVotes);
  useEffect(() => {
    fetchFreshVotesRef.current = fetchFreshVotes;
  }, [fetchFreshVotes]);

  // Refresh votes when page becomes visible (user navigates back) or on focus
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // Refresh votes when page becomes visible (debounced by fetchFreshVotes)
        fetchFreshVotesRef.current();
      }
    };

    const handleFocus = () => {
      // Also refresh when window regains focus (user navigates back)
      fetchFreshVotesRef.current();
    };

    // Use popstate to detect browser back/forward navigation
    const handlePopState = () => {
      setTimeout(() => {
        fetchFreshVotesRef.current();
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
  }, [fetchFreshVotes]); // Only recreate listeners when fetchFreshVotes changes (which happens when discussionId changes)
  
  const handleVoteClick = useCallback(async (voteType: 'upvote' | 'downvote') => {
    const canProceed = handleAuthAction('vote', () => {
      // This will only run if user is signed in
    })
    
    if (!canProceed) {
      return
    }
    
    if (isVotingRef.current) {
      return
    }

    isVotingRef.current = true
    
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
    } finally {
      // Always clear the voting flag, even if there was an error
      isVotingRef.current = false;
    }
  }, [handleAuthAction, handleVote, onVoteUpdate, discussionId, userVote, localUpvotes, localDownvotes])
  
  const isUpvoted = userVote === 'upvote';
  const isDownvoted = userVote === 'downvote';
  
  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          onClick={() => handleVoteClick('upvote')}
          animate={{ 
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isUpvoted ? 'text-green-600 dark:text-green-500' : 'text-gray-600 hover:text-green-600 dark:text-muted-foreground dark:hover:text-green-500'}`}
        >
          <VoteUpIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{upvotes}</span>
        </motion.button>
        <motion.button
          type="button"
          onClick={() => handleVoteClick('downvote')}
          animate={{ 
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isDownvoted ? 'text-red-600 dark:text-red-500' : 'text-gray-600 hover:text-red-600 dark:text-muted-foreground dark:hover:text-red-500'}`}
        >
          <VoteDownIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{downvotes}</span>
        </motion.button>
      </div>
    </>
  )
}
