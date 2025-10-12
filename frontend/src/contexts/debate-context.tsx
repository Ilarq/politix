'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuthSafe } from '@/hooks/use-auth-safe';

interface DebateState {
  debate: any | null;
  isActive: boolean;
  timeRemaining: number;
  currentRound: any | null;
  messages: any[];
  submissions: any[];
  slotsRemaining: number;
  keepVotes: number;
  swapVotes: number;
}

interface DebateContextType {
  debateState: DebateState;
  setDebateState: React.Dispatch<React.SetStateAction<DebateState>>;
  isConnected: boolean;
  joinDebate: (debateId: string) => void;
  submitMessage: (content: string) => void;
  submitHook: (content: string) => void;
  voteSubmission: (submissionId: string, voteType: 'upvote' | 'downvote') => void;
  voteKeepSwap: (voteType: 'keep' | 'swap') => void;
  addReaction: (messageId: string, emoji: string) => void;
  socket: any;
}

const DebateContext = createContext<DebateContextType | undefined>(undefined);

export const useDebate = () => {
  const context = useContext(DebateContext);
  if (context === undefined) {
    throw new Error('useDebate must be used within a DebateProvider');
  }
  return context;
};

export const DebateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isSignedIn, getToken } = useAuthSafe();
  const [socket, setSocket] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [debateState, setDebateState] = useState<DebateState>({
    debate: null,
    isActive: false,
    timeRemaining: 0,
    currentRound: null,
    messages: [],
    submissions: [],
    slotsRemaining: 0,
    keepVotes: 0,
    swapVotes: 0,
  });

  const socketRef = useRef<any>(null);

  useEffect(() => {
    if (isSignedIn) {
      // WebSocket disabled for production deployment
      console.log('WebSocket disabled for production deployment');
      setIsConnected(false);
    }
  }, [isSignedIn]);

  const joinDebate = (debateId: string) => {
    console.log('Debate join disabled - WebSocket not available');
  };

  const submitMessage = (content: string) => {
    console.log('Message submit disabled - WebSocket not available');
  };

  const submitHook = (content: string) => {
    console.log('Hook submit disabled - WebSocket not available');
  };

  const voteSubmission = (submissionId: string, voteType: 'upvote' | 'downvote') => {
    console.log('Vote submission disabled - WebSocket not available');
  };

  const voteKeepSwap = (voteType: 'keep' | 'swap') => {
    console.log('Keep/swap vote disabled - WebSocket not available');
  };

  const addReaction = (messageId: string, emoji: string) => {
    console.log('Reaction disabled - WebSocket not available');
  };

  return (
    <DebateContext.Provider
      value={{
        debateState,
        setDebateState,
        isConnected,
        joinDebate,
        submitMessage,
        submitHook,
        voteSubmission,
        voteKeepSwap,
        addReaction,
        socket,
      }}
    >
      {children}
    </DebateContext.Provider>
  );
};