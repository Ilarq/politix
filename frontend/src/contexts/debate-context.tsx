'use client';

import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useUser, useAuth } from '@clerk/nextjs';

interface DebateState {
  debate: any | null;
  timeRemaining: number;
  isActive: boolean;
  submissions: any[];
  leaderboard: any[];
  currentRound: any | null;
  messages: any[];
  slotsRemaining: {
    GOOD: number;
    BAD: number;
  };
  keepVotes: number;
  swapVotes: number;
}

interface DebateContextType {
  socket: Socket | null;
  debateState: DebateState;
  isConnected: boolean;
  joinDebate: (debateId: string) => void;
  leaveDebate: (debateId: string) => void;
  submitHook: (side: string, text: string) => void;
  voteSubmission: (submissionId: string, value: number) => void;
  submitMessage: (content: string) => void;
  voteKeepSwap: (vote: 'KEEP' | 'SWAP') => void;
  addReaction: (messageId: string, type: string) => void;
}

const DebateContext = createContext<DebateContextType | undefined>(undefined);

export const useDebate = () => {
  const context = useContext(DebateContext);
  if (!context) {
    throw new Error('useDebate must be used within a DebateProvider');
  }
  return context;
};

interface DebateProviderProps {
  children: React.ReactNode;
}

export const DebateProvider: React.FC<DebateProviderProps> = ({ children }) => {
  const { user, isSignedIn } = useUser();
  const { getToken } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [debateState, setDebateState] = useState<DebateState>({
    debate: null,
    timeRemaining: 0,
    isActive: false,
    submissions: [],
    leaderboard: [],
    currentRound: null,
    messages: [],
    slotsRemaining: { GOOD: 250, BAD: 250 },
    keepVotes: 0,
    swapVotes: 0,
  });

  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (isSignedIn && user) {
      // Initialize socket connection
      const initializeSocket = async () => {
        try {
          const token = await getToken();
          console.log('Initializing WebSocket connection...');
          
          const newSocket = io('http://localhost:3001', {
            auth: {
              token,
            },
            transports: ['websocket', 'polling'],
            timeout: 10000,
            forceNew: true
          });

          newSocket.on('connect', () => {
            console.log('Connected to debate server');
            setIsConnected(true);
          });

          newSocket.on('disconnect', (reason) => {
            console.log('Disconnected from debate server:', reason);
            setIsConnected(false);
          });

          newSocket.on('connect_error', (error) => {
            console.error('WebSocket connection error:', error);
            setIsConnected(false);
          });

        newSocket.on('debate-state', (data) => {
          setDebateState(prev => ({
            ...prev,
            debate: data.debate,
            timeRemaining: data.timeRemaining,
            isActive: data.isActive,
            currentRound: data.debate?.rounds?.[0] || null,
            messages: data.debate?.rounds?.[0]?.messages || [],
          }));
        });

        newSocket.on('submission-added', (data) => {
          setDebateState(prev => ({
            ...prev,
            submissions: [...prev.submissions, data.submission],
            slotsRemaining: data.slotsRemaining,
          }));
        });

        newSocket.on('vote-updated', (data) => {
          setDebateState(prev => ({
            ...prev,
            submissions: prev.submissions.map(sub => 
              sub.id === data.submissionId 
                ? { ...sub, voteCount: data.voteCount }
                : sub
            ),
          }));
        });

        newSocket.on('message-added', (message) => {
          setDebateState(prev => ({
            ...prev,
            messages: [...prev.messages, message],
          }));
        });

        newSocket.on('round-state-updated', (data) => {
          setDebateState(prev => ({
            ...prev,
            currentRound: {
              ...prev.currentRound,
              state: data.state,
              currentDebater: data.currentDebater,
              turnOrder: data.turnOrder,
            },
          }));
        });

        newSocket.on('keep-swap-votes-updated', (data) => {
          setDebateState(prev => ({
            ...prev,
            keepVotes: data.keepVotes,
            swapVotes: data.swapVotes,
          }));
        });

        newSocket.on('reactions-updated', (data) => {
          setDebateState(prev => ({
            ...prev,
            messages: prev.messages.map(msg =>
              msg.id === data.messageId
                ? { ...msg, reactions: data.reactions }
                : msg
            ),
          }));
        });

        newSocket.on('debate-ended', () => {
          setDebateState(prev => ({
            ...prev,
            isActive: false,
          }));
        });

        // Error handlers
        newSocket.on('submission-error', (error) => {
          console.error('Submission error:', error);
          // You might want to show a toast notification here
        });

        newSocket.on('vote-error', (error) => {
          console.error('Vote error:', error);
          // You might want to show a toast notification here
        });

        newSocket.on('message-error', (error) => {
          console.error('Message error:', error);
          // You might want to show a toast notification here
        });

        newSocket.on('reaction-error', (error) => {
          console.error('Reaction error:', error);
          // You might want to show a toast notification here
        });

          setSocket(newSocket);
          socketRef.current = newSocket;

          return () => {
            newSocket.close();
            setSocket(null);
            socketRef.current = null;
          };
        } catch (error) {
          console.error('Failed to initialize WebSocket:', error);
          setIsConnected(false);
        }
      };

      initializeSocket();
    }
  }, [isSignedIn, user, getToken]);

  const joinDebate = (debateId: string) => {
    if (socket) {
      socket.emit('join-debate', { debateId });
    }
  };

  const leaveDebate = (debateId: string) => {
    if (socket) {
      socket.emit('leave-debate', { debateId });
    }
  };

  const submitHook = (side: string, text: string) => {
    if (socket && debateState.debate) {
      socket.emit('submit-hook', {
        debateId: debateState.debate.id,
        side,
        text,
      });
    }
  };

  const voteSubmission = (submissionId: string, value: number) => {
    if (socket) {
      socket.emit('vote-submission', { submissionId, value });
    }
  };

  const submitMessage = (content: string) => {
    if (socket && debateState.currentRound) {
      socket.emit('submit-message', {
        roundId: debateState.currentRound.id,
        content,
      });
    }
  };

  const voteKeepSwap = (vote: 'KEEP' | 'SWAP') => {
    if (socket && debateState.debate) {
      socket.emit('vote-keep-swap', {
        debateId: debateState.debate.id,
        vote,
      });
    }
  };

  const addReaction = (messageId: string, type: string) => {
    if (socket) {
      socket.emit('add-reaction', { messageId, type });
    }
  };

  const value: DebateContextType = {
    socket,
    debateState,
    isConnected,
    joinDebate,
    leaveDebate,
    submitHook,
    voteSubmission,
    submitMessage,
    voteKeepSwap,
    addReaction,
  };

  return (
    <DebateContext.Provider value={value}>
      {children}
    </DebateContext.Provider>
  );
};
