'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuthSafe } from '@/hooks/use-auth-safe';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { generateApiUserId } from '@/lib/user-id-manager';
import toast from 'react-hot-toast';

// Types for different voteable entities
export type VoteableEntity = 'article' | 'discussion' | 'comment' | 'user-question' | 'user-reply';
export type VoteType = 'upvote' | 'downvote' | null;

interface VoteState {
  [entityId: string]: {
    voteType: VoteType;
    upvotes: number;
    downvotes: number;
    lastUpdated: number;
  };
}

interface VotingContextType {
  // Vote state management
  getVoteState: (entityId: string) => VoteState[string] | null;
  setVoteState: (entityId: string, voteType: VoteType, upvotes: number, downvotes: number) => void;
  
  // Vote actions
  handleVote: (entityId: string, entityType: VoteableEntity, voteType: VoteType) => Promise<boolean>;
  
  // Visual indicators
  isVoted: (entityId: string, voteType: VoteType) => boolean;
  getVoteCounts: (entityId: string) => { upvotes: number; downvotes: number } | null;
  
  // Loading states
  isLoading: (entityId: string) => boolean;
  setLoading: (entityId: string, loading: boolean) => void;
}

const VotingContext = createContext<VotingContextType | undefined>(undefined);

export const useVoting = () => {
  const context = useContext(VotingContext);
  if (context === undefined) {
    throw new Error('useVoting must be used within a VotingProvider');
  }
  return context;
};

export const VotingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isSignedIn, getToken } = useAuthSafe();
  const { getPreference, setPreference } = useUserPreferences();
  
  // Global vote state - stores all votes across the platform
  const [voteState, setVoteStateInternal] = useState<VoteState>({});
  
  // Loading states for each entity
  const [loadingStates, setLoadingStates] = useState<{ [entityId: string]: boolean }>({});
  
  // Load saved vote states from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const savedVotes = localStorage.getItem('global-vote-state');
        if (savedVotes) {
          const parsed = JSON.parse(savedVotes);
          setVoteStateInternal(parsed);
        }
      } catch (error) {
        console.error('Error loading saved vote state:', error);
      }
    }
  }, []);

  // Load user's vote states from server when user signs in
  useEffect(() => {
    if (isSignedIn && typeof window !== 'undefined') {
      loadUserVoteStates();
    }
  }, [isSignedIn]);

  // Function to load all user vote states from server
  const loadUserVoteStates = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;

      // This would need to be implemented as a bulk endpoint
      // For now, we'll rely on individual components to load their states
      console.log('User signed in, vote states will be loaded by individual components');
    } catch (error) {
      console.error('Error loading user vote states:', error);
    }
  }, [isSignedIn, getToken]);
  
  // Save vote states to localStorage whenever they change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('global-vote-state', JSON.stringify(voteState));
      } catch (error) {
        console.error('Error saving vote state:', error);
      }
    }
  }, [voteState]);
  
  // Get vote state for a specific entity
  const getVoteState = useCallback((entityId: string) => {
    return voteState[entityId] || null;
  }, [voteState]);
  
  // Set vote state for a specific entity
  const setVoteState = useCallback((entityId: string, voteType: VoteType, upvotes: number, downvotes: number) => {
    setVoteStateInternal(prev => ({
      ...prev,
      [entityId]: {
        voteType,
        upvotes,
        downvotes,
        lastUpdated: Date.now()
      }
    }));
  }, []);
  
  // Check if an entity has a specific vote type
  const isVoted = useCallback((entityId: string, voteType: VoteType) => {
    const state = voteState[entityId];
    return state ? state.voteType === voteType : false;
  }, [voteState]);
  
  // Get vote counts for an entity
  const getVoteCounts = useCallback((entityId: string) => {
    const state = voteState[entityId];
    return state ? { upvotes: state.upvotes, downvotes: state.downvotes } : null;
  }, [voteState]);
  
  // Check if an entity is currently loading
  const isLoading = useCallback((entityId: string) => {
    return loadingStates[entityId] || false;
  }, [loadingStates]);
  
  // Set loading state for an entity
  const setLoading = useCallback((entityId: string, loading: boolean) => {
    setLoadingStates(prev => ({
      ...prev,
      [entityId]: loading
    }));
  }, []);
  
  // Handle voting for any entity type
  const handleVote = useCallback(async (entityId: string, entityType: VoteableEntity, voteType: VoteType) => {
    if (!isSignedIn) {
      return false;
    }
    
    // If voteType is null, we need to determine what to toggle off
    if (voteType === null) {
      const currentState = getVoteState(entityId);
      if (currentState?.voteType === 'upvote') {
        voteType = 'upvote'; // Toggle off upvote
      } else if (currentState?.voteType === 'downvote') {
        voteType = 'downvote'; // Toggle off downvote
      } else {
        // No current vote, nothing to toggle
        return false;
      }
    }
    
    setLoading(entityId, true);
    
    try {
      const token = await getToken();
      
      // Get userId for the request
      let userId = null;
      if (isSignedIn) {
        userId = 'signed-in-user'; // Placeholder, actual userId handled by API
      } else {
        userId = generateApiUserId();
      }
      
      // Determine the API endpoint based on entity type
      let endpoint = '';
      let requestBody: any = { voteType, userId };
      
      switch (entityType) {
        case 'article':
          endpoint = `/api/vote/${entityId}`;
          requestBody = { voteType, userId };
          break;
        case 'discussion':
          endpoint = `/api/discussions/user/${entityId}/vote`;
          requestBody = { voteType, userId };
          break;
        case 'comment':
          endpoint = `/api/comments/${entityId}/vote`;
          requestBody = { voteType, userId };
          break;
        case 'user-question':
          endpoint = `/api/discussions/user-questions/${entityId}/vote`;
          requestBody = { voteType, userId };
          break;
        case 'user-reply':
          endpoint = `/api/discussions/user-replies/${entityId}/vote`;
          requestBody = { voteType, userId };
          break;
        default:
          throw new Error(`Unknown entity type: ${entityType}`);
      }
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      });
      
      if (response.ok) {
        const data = await response.json();
        
        // Update global state with the response and ensure it persists
        // Use the actual userVote from server response, not the request voteType
        const actualVoteType = data.userVote === 1 ? 'upvote' : data.userVote === -1 ? 'downvote' : null;
        
        // Only update if the server response differs from current optimistic state
        // This preserves immediate optimistic updates while ensuring server consistency
        setVoteStateInternal(prev => {
          const currentState = prev[entityId];
          const serverUpvotes = data.upvotes || 0;
          const serverDownvotes = data.downvotes || 0;
          
          // If optimistic state matches server state, keep optimistic state for immediate feedback
          if (currentState && 
              currentState.voteType === actualVoteType &&
              Math.abs(currentState.upvotes - serverUpvotes) <= 1 &&
              Math.abs(currentState.downvotes - serverDownvotes) <= 1) {
            return prev; // Keep optimistic state
          }
          
          // Otherwise, use server state
          return {
            ...prev,
            [entityId]: {
              voteType: actualVoteType,
              upvotes: serverUpvotes,
              downvotes: serverDownvotes,
              lastUpdated: Date.now()
            }
          };
        });
        
        return true;
      } else {
        console.error('Vote failed:', response.status, response.statusText);
        return false;
      }
    } catch (error) {
      console.error('Error voting:', error);
      return false;
    } finally {
      setLoading(entityId, false);
    }
  }, [isSignedIn, getToken, setLoading, setVoteState]);
  
  const contextValue: VotingContextType = {
    getVoteState,
    setVoteState,
    handleVote,
    isVoted,
    getVoteCounts,
    isLoading,
    setLoading,
  };
  
  return (
    <VotingContext.Provider value={contextValue}>
      {children}
    </VotingContext.Provider>
  );
};
