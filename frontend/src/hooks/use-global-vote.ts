'use client';

import { useVoting, VoteableEntity, VoteType } from '@/contexts/voting-context';
import { useCallback, useEffect, useRef } from 'react';
import { useAuthSafe } from './use-auth-safe';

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
  
  const { isSignedIn, getToken } = useAuthSafe();
  
  // Track if we're currently loading to prevent race conditions
  const isLoadingRef = useRef(false);
  const hasLoadedRef = useRef(false);
  
  // Function to load vote state from server
  const loadVoteStateFromServer = useCallback(async () => {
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
          endpoint = `/api/discussions/user-replies/${entityId}/vote`;
          break;
        default:
          return;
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
        
        // Update global state with server data
        const voteType = data.userVote === 1 ? 'upvote' : data.userVote === -1 ? 'downvote' : null;
        setVoteState(entityId, voteType, data.upvotes || initialUpvotes, data.downvotes || initialDownvotes);
        hasLoadedRef.current = true;
      }
    } catch (error) {
      console.error('Error loading vote state from server:', error);
    } finally {
      isLoadingRef.current = false;
    }
  }, [entityId, entityType, getToken, setVoteState, initialUpvotes, initialDownvotes]);
  
  // Load vote state from server when component mounts or auth state changes
  useEffect(() => {
    if (entityId && !hasLoadedRef.current) {
      loadVoteStateFromServer();
    }
  }, [entityId, loadVoteStateFromServer]);
  
  // Load vote state when authentication state changes (but only once per auth change)
  useEffect(() => {
    if (entityId && isSignedIn && !hasLoadedRef.current) {
      loadVoteStateFromServer();
    }
  }, [isSignedIn, entityId, loadVoteStateFromServer]);
  
  // Get current vote counts (from global state or initial values)
  const voteCounts = getVoteCounts(entityId) || { upvotes: initialUpvotes, downvotes: initialDownvotes };
  const { upvotes, downvotes } = voteCounts;
  
  // Check current vote status
  const isUpvoted = isVoted(entityId, 'upvote');
  const isDownvoted = isVoted(entityId, 'downvote');
  const isCurrentlyLoading = isLoading(entityId);
  
  // Handle voting with optimistic updates
  const handleVoteClick = useCallback(async (voteType: VoteType) => {
    if (isCurrentlyLoading) {
      return false;
    }
    
    // Determine the new vote type
    let newVoteType: VoteType = voteType;
    
    if (voteType === 'upvote' && isUpvoted) {
      newVoteType = null; // Toggle off upvote
    } else if (voteType === 'downvote' && isDownvoted) {
      newVoteType = null; // Toggle off downvote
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
    
    // Handle the actual vote
    const success = await handleVote(entityId, entityType, newVoteType);
    
    if (!success) {
      // Rollback on failure - restore original state
      const originalVoteType = isUpvoted ? 'upvote' : isDownvoted ? 'downvote' : null;
      setVoteState(entityId, originalVoteType, upvotes, downvotes);
    } else {
      // Ensure the state persists even after API call
      setVoteState(entityId, newVoteType, optimisticUpvotes, optimisticDownvotes);
    }
    
    return success;
  }, [
    isCurrentlyLoading,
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
