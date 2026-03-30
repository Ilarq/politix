'use client';

import { useVoting, VoteableEntity, VoteType } from '@/contexts/voting-context';
import { useCallback, useEffect, useRef } from 'react';
import { useAuthSafe } from './use-auth-safe';
import { generateApiUserId } from '@/lib/user-id-manager';

/** GET endpoints mix string labels and numeric (1 / -1) userVote — normalize for context + highlight after refresh */
function userVoteFromApiPayload(raw: unknown): VoteType {
  if (raw === 'upvote' || raw === 1) return 'upvote';
  if (raw === 'downvote' || raw === -1) return 'downvote';
  return null;
}

interface UseGlobalVoteProps {
  entityId: string;
  entityType: VoteableEntity;
  initialUpvotes: number;
  initialDownvotes: number;
}

export function useGlobalVote({
  entityId,
  entityType,
  initialUpvotes,
  initialDownvotes,
}: UseGlobalVoteProps) {
  const {
    getVoteState,
    setVoteState,
    handleVote,
    isVoted,
    getVoteCounts,
    isLoading,
    setLoading,
  } = useVoting();
  
  const { isSignedIn, userId: clerkUserId, isLoaded, getToken } = useAuthSafe();
  
  // Track if we're currently loading to prevent race conditions
  const isLoadingRef = useRef(false);
  
  // Function to load vote state from server
  const loadVoteStateFromServer = useCallback(async () => {
    if (!isLoaded) {
      return;
    }
    // Prevent multiple simultaneous calls
    if (isLoadingRef.current) {
      return;
    }
    
    isLoadingRef.current = true;
    
    try {
      const token = await getToken();
      
      // Determine the API endpoint based on entity type
      let endpoint = '';
      
      switch (entityType) {
        case 'article':
          endpoint = `/api/vote/${entityId}`;
          break;
        case 'discussion':
          endpoint = `/api/discussions/user/${entityId}/vote`;
          break;
        case 'comment':
          endpoint = `/api/comments/${entityId}/vote`;
          break;
        case 'user-question':
          endpoint = `/api/discussions/user-questions/${entityId}/vote`;
          break;
        case 'user-reply':
          endpoint = `/api/user-reply-votes/${entityId}`;
          break;
        default:
          return;
      }

      // APIs that scope userVote by query param need the same id as POST (Clerk id when signed in)
      if (entityType === 'discussion' || entityType === 'user-question' || entityType === 'user-reply') {
        const uid = generateApiUserId(clerkUserId ?? null, isSignedIn);
        const sep = endpoint.includes('?') ? '&' : '?';
        endpoint = `${endpoint}${sep}userId=${encodeURIComponent(uid)}&t=${Date.now()}`;
      }
      
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const response = await fetch(endpoint, {
        method: 'GET',
        headers,
      });
      
      if (response.ok) {
        const data = await response.json();
        
        const voteType = userVoteFromApiPayload(data.userVote);
        setVoteState(entityId, voteType, data.upvotes || initialUpvotes, data.downvotes || initialDownvotes);
      }
    } catch (error) {
    } finally {
      isLoadingRef.current = false;
    }
  }, [entityId, entityType, isLoaded, clerkUserId, isSignedIn, getToken, setVoteState, initialUpvotes, initialDownvotes]);
  
  // Reload when entity or auth identity changes (fixes missing highlight after refresh)
  useEffect(() => {
    if (!entityId || !isLoaded) return;
    loadVoteStateFromServer();
  }, [entityId, isLoaded, clerkUserId, isSignedIn, loadVoteStateFromServer]);
  
  // Get current vote counts (from global state or initial values)
  const voteCounts = getVoteCounts(entityId) || { upvotes: initialUpvotes, downvotes: initialDownvotes };
  const { upvotes, downvotes } = voteCounts;
  
  // Check current vote status
  const isUpvoted = isVoted(entityId, 'upvote');
  const isDownvoted = isVoted(entityId, 'downvote');
  const isCurrentlyLoading = isLoading(entityId);
  
  // Handle voting with optimistic updates
  const handleVoteClick = useCallback(async (voteType: VoteType) => {
    if (voteType !== 'upvote' && voteType !== 'downvote') {
      return false;
    }

    // Target UI state after this click (null = removed)
    let newVoteType: VoteType = voteType;

    if (voteType === 'upvote' && isUpvoted) {
      newVoteType = null;
    } else if (voteType === 'downvote' && isDownvoted) {
      newVoteType = null;
    }
    
    // Calculate optimistic vote counts
    let optimisticUpvotes = upvotes;
    let optimisticDownvotes = downvotes;
    
    if (newVoteType === 'upvote') {
      if (isDownvoted) {
        // Switching from downvote to upvote
        optimisticUpvotes = upvotes + 1;
        optimisticDownvotes = Math.max(0, downvotes - 1);
      } else if (!isUpvoted) {
        // New upvote
        optimisticUpvotes = upvotes + 1;
      }
    } else if (newVoteType === 'downvote') {
      if (isUpvoted) {
        // Switching from upvote to downvote
        optimisticDownvotes = downvotes + 1;
        optimisticUpvotes = Math.max(0, upvotes - 1);
      } else if (!isDownvoted) {
        // New downvote
        optimisticDownvotes = downvotes + 1;
      }
    } else {
      // Removing vote
      if (isUpvoted) {
        optimisticUpvotes = Math.max(0, upvotes - 1);
      } else if (isDownvoted) {
        optimisticDownvotes = Math.max(0, downvotes - 1);
      }
    }
    
    // Apply optimistic update immediately and persist it
    setVoteState(entityId, newVoteType, optimisticUpvotes, optimisticDownvotes);

    // Always send the clicked direction; APIs toggle when it matches the existing vote
    const success = await handleVote(entityId, entityType, voteType);

    if (!success) {
      // Rollback on failure - restore original state
      const originalVoteType = isUpvoted ? 'upvote' : isDownvoted ? 'downvote' : null;
      setVoteState(entityId, originalVoteType, upvotes, downvotes);
    }
    // On success, VotingProvider applies server upvotes/downvotes — do not overwrite with optimistic.

    return success;
  }, [
    isUpvoted,
    isDownvoted,
    upvotes,
    downvotes,
    handleVote,
    entityId,
    entityType,
    setVoteState,
  ]);
  
  return {
    // Vote counts
    upvotes,
    downvotes,
    
    // Vote status
    isUpvoted,
    isDownvoted,
    userVote: isUpvoted ? 'upvote' : isDownvoted ? 'downvote' : null,
    
    // Loading state
    loading: isCurrentlyLoading,
    
    // Actions
    handleVote: handleVoteClick,
    
    // Direct access to context methods
    getVoteState: () => getVoteState(entityId),
    setVoteState: (voteType: VoteType, upvotes: number, downvotes: number) => 
      setVoteState(entityId, voteType, upvotes, downvotes),
  };
}
