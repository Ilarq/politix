"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useAuthSafe } from '@/hooks/use-auth-safe';
import { generateApiUserId } from '@/lib/user-id-manager';
import toast from 'react-hot-toast';

interface VoteState {
  upvotes: number | undefined; // Allow undefined to trigger fallback in components
  downvotes: number | undefined;
  userVote: 'upvote' | 'downvote' | null;
  loading: boolean;
}

interface VotingSyncContextType {
  getVoteState: (entityId: string, entityType: string) => VoteState;
  updateVoteState: (entityId: string, entityType: string, newState: Partial<VoteState>) => void;
  handleVote: (entityId: string, entityType: string, voteType: 'upvote' | 'downvote') => Promise<boolean>;
  loadUserVote: (entityId: string, entityType: string) => Promise<void>;
}

const VotingSyncContext = createContext<VotingSyncContextType | undefined>(undefined);

export function VotingSyncProvider({ children }: { children: React.ReactNode }) {
  const [voteStates, setVoteStates] = useState<Record<string, VoteState>>({});
  const { isSignedIn, getToken } = useAuthSafe();

  const getEntityKey = (entityId: string, entityType: string) => `${entityType}:${entityId}`;

  const getVoteState = useCallback((entityId: string, entityType: string): VoteState => {
    const key = getEntityKey(entityId, entityType);
    const state = voteStates[key];
    // Return actual state if exists, otherwise return default with undefined values
    // This allows components to use fallback values (like initialUpvotes)
    if (state) {
      return state;
    }
    return {
      upvotes: undefined as any, // Use undefined to trigger fallback in components
      downvotes: undefined as any,
      userVote: null,
      loading: false
    };
  }, [voteStates]);

  const updateVoteState = useCallback((entityId: string, entityType: string, newState: Partial<VoteState>) => {
    const key = getEntityKey(entityId, entityType);
    setVoteStates(prev => {
      const current = prev[key] || {
        upvotes: undefined as any,
        downvotes: undefined as any,
        userVote: null,
        loading: false
      };
      return {
        ...prev,
        [key]: {
          ...current,
          ...newState
        }
      };
    });
  }, []);

  const loadUserVote = useCallback(async (entityId: string, entityType: string) => {
    try {
      const userId = generateApiUserId(null, isSignedIn);
      if (!userId) {
        updateVoteState(entityId, entityType, { userVote: null });
        return;
      }

      // Determine the correct API endpoint based on entity type
      let endpoint = '';
      switch (entityType) {
        case 'discussion':
          endpoint = `/api/discussions/user/${entityId}/vote`;
          break;
        case 'user-question':
          endpoint = `/api/discussions/user-questions/${entityId}/vote`;
          break;
        case 'user-answer':
          endpoint = `/api/discussions/user-answers/${entityId}/vote`;
          break;
        default:
          console.warn(`Unknown entity type: ${entityType}`);
          return;
      }

      const response = await fetch(`${endpoint}?userId=${userId}&t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        // Also update vote counts if provided (for seeded votes)
        if (data.upvotes !== undefined || data.downvotes !== undefined) {
          updateVoteState(entityId, entityType, {
            upvotes: data.upvotes ?? 0,
            downvotes: data.downvotes ?? 0,
            userVote: data.userVote || null
          });
        } else {
          updateVoteState(entityId, entityType, { userVote: data.userVote || null });
        }
      } else {
        updateVoteState(entityId, entityType, { userVote: null });
      }
    } catch (error) {
      updateVoteState(entityId, entityType, { userVote: null });
    }
  }, [isSignedIn, updateVoteState]);

  const handleVote = useCallback(async (entityId: string, entityType: string, voteType: 'upvote' | 'downvote'): Promise<boolean> => {
    if (!isSignedIn) {
      toast.error('Please sign in to vote');
      return false;
    }

    const currentState = getVoteState(entityId, entityType);
    
    // Prevent multiple simultaneous vote requests
    if (currentState.loading) {
      return false;
    }

    // Set loading state
    updateVoteState(entityId, entityType, { loading: true });

    // Store original values for rollback (use 0 as fallback if undefined)
    const previousUpvotes = currentState.upvotes ?? 0;
    const previousDownvotes = currentState.downvotes ?? 0;
    const previousUserVote = currentState.userVote;

    // Determine if this is a toggle-off case
    const isToggleOff = previousUserVote === voteType;
    
    if (!isToggleOff) {
      // Calculate optimistic updates (use 0 as fallback if undefined)
      const currentUpvotes = currentState.upvotes ?? 0;
      const currentDownvotes = currentState.downvotes ?? 0;
      let optimisticUpvotes = currentUpvotes;
      let optimisticDownvotes = currentDownvotes;
      let optimisticUserVote: 'upvote' | 'downvote' | null = voteType;

      if (previousUserVote) {
        // Switch vote type
        if (voteType === 'upvote') {
          optimisticUpvotes = currentUpvotes + 1;
          optimisticDownvotes = Math.max(0, currentDownvotes - 1);
        } else {
          optimisticDownvotes = currentDownvotes + 1;
          optimisticUpvotes = Math.max(0, currentUpvotes - 1);
        }
      } else {
        // New vote
        if (voteType === 'upvote') {
          optimisticUpvotes = currentUpvotes + 1;
        } else {
          optimisticDownvotes = currentDownvotes + 1;
        }
      }

      // Apply optimistic update
      updateVoteState(entityId, entityType, {
        upvotes: optimisticUpvotes,
        downvotes: optimisticDownvotes,
        userVote: optimisticUserVote
      });
    }

    try {
      const token = await getToken();
      const userId = generateApiUserId(null, isSignedIn);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Determine the correct API endpoint based on entity type
      let endpoint = '';
      let body: any = { voteType, userId };
      
      switch (entityType) {
        case 'discussion':
          endpoint = `/api/discussions/user/${entityId}/vote`;
          break;
        case 'user-question':
          endpoint = `/api/discussions/user-questions/${entityId}/vote`;
          body = { value: voteType === 'upvote' ? 1 : -1, userId };
          break;
        case 'user-answer':
          endpoint = `/api/discussions/user-answers/${entityId}/vote`;
          body = { value: voteType === 'upvote' ? 1 : -1, userId };
          break;
        default:
          throw new Error(`Unknown entity type: ${entityType}`);
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      
      if (!response.ok) {
        throw new Error('Failed to vote');
      }
      
      const data = await response.json();
      
      // Update with server response (ensure numbers, not undefined)
      updateVoteState(entityId, entityType, {
        upvotes: data.upvotes ?? 0,
        downvotes: data.downvotes ?? 0,
        userVote: data.userVote || (data.message && data.message.includes('removed') ? null : voteType)
      });
      
      toast.success(data.message || (voteType === 'upvote' ? 'Upvoted!' : 'Downvoted!'));
      
      // Dispatch custom event to notify other components
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('voteUpdated', { 
          detail: { 
            entityId, 
            entityType,
            voteType,
            upvotes: data.upvotes,
            downvotes: data.downvotes
          } 
        }));
      }
      
      return true;
    } catch (error) {
      
      // Revert to previous state on error
      if (!isToggleOff) {
        updateVoteState(entityId, entityType, {
          upvotes: previousUpvotes,
          downvotes: previousDownvotes,
          userVote: previousUserVote
        });
      }
      
      toast.error('Failed to vote. Please try again.');
      return false;
    } finally {
      updateVoteState(entityId, entityType, { loading: false });
    }
  }, [isSignedIn, getToken, getVoteState, updateVoteState]);

  // Listen for vote update events from other components
  useEffect(() => {
    const handleVoteUpdate = (event: CustomEvent) => {
      const { entityId, entityType, upvotes, downvotes } = event.detail;
      updateVoteState(entityId, entityType, { upvotes, downvotes });
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('voteUpdated', handleVoteUpdate as EventListener);
      return () => {
        window.removeEventListener('voteUpdated', handleVoteUpdate as EventListener);
      };
    }
  }, [updateVoteState]);

  const value: VotingSyncContextType = {
    getVoteState,
    updateVoteState,
    handleVote,
    loadUserVote
  };

  return (
    <VotingSyncContext.Provider value={value}>
      {children}
    </VotingSyncContext.Provider>
  );
}

export function useVotingSync() {
  const context = useContext(VotingSyncContext);
  if (context === undefined) {
    throw new Error('useVotingSync must be used within a VotingSyncProvider');
  }
  return context;
}










