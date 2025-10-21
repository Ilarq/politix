'use client';

import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useVoting, VoteableEntity, VoteType } from '@/contexts/voting-context';
import { useAuthSafe } from '@/hooks/use-auth-safe';
import { SignInPrompt } from '@/components/ui/signin-prompt';

interface GlobalVoteButtonProps {
  entityId: string;
  entityType: VoteableEntity;
  initialUpvotes: number;
  initialDownvotes: number;
  onVoteUpdate?: (newCounts: { upvotes: number; downvotes: number }) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showCounts?: boolean;
}

export function GlobalVoteButton({
  entityId,
  entityType,
  initialUpvotes,
  initialDownvotes,
  onVoteUpdate,
  className = '',
  size = 'md',
  showCounts = true,
}: GlobalVoteButtonProps) {
  const { isVoted, getVoteCounts, handleVote, isLoading } = useVoting();
  const { isSignedIn } = useAuthSafe();
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  
  // Get current vote counts (from global state or initial values)
  const voteCounts = getVoteCounts(entityId) || { upvotes: initialUpvotes, downvotes: initialDownvotes };
  const { upvotes, downvotes } = voteCounts;
  
  // Check current vote status
  const isUpvoted = isVoted(entityId, 'upvote');
  const isDownvoted = isVoted(entityId, 'downvote');
  const isCurrentlyLoading = isLoading(entityId);
  
  // Size classes
  const sizeClasses = {
    sm: 'text-sm px-2 py-1',
    md: 'text-base px-3 py-2',
    lg: 'text-lg px-4 py-3',
  };
  
  const iconSizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  };
  
  const handleVoteClick = useCallback(async (voteType: VoteType) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }
    
    if (isCurrentlyLoading) {
      return; // Prevent multiple clicks
    }
    
    // Visual feedback
    setFlash(voteType === 'upvote' ? 'up' : 'down');
    setTimeout(() => setFlash(null), 200);
    
    // Determine the new vote type
    let newVoteType: VoteType = voteType;
    
    if (voteType === 'upvote' && isUpvoted) {
      newVoteType = null; // Toggle off upvote
    } else if (voteType === 'downvote' && isDownvoted) {
      newVoteType = null; // Toggle off downvote
    }
    
    // Handle the vote
    const success = await handleVote(entityId, entityType, newVoteType);
    
    if (success && onVoteUpdate) {
      // Get updated counts and notify parent
      const updatedCounts = getVoteCounts(entityId) || { upvotes, downvotes };
      onVoteUpdate(updatedCounts);
    }
    
    // Ensure the visual state persists by forcing a re-render
    // The handleVote function should maintain the state, but this ensures it
  }, [
    isSignedIn,
    isCurrentlyLoading,
    handleVote,
    entityId,
    entityType,
    isUpvoted,
    isDownvoted,
    onVoteUpdate,
    getVoteCounts,
    upvotes,
    downvotes,
  ]);
  
  return (
    <>
      <div className={`flex items-center gap-1 ${className}`}>
        {/* Upvote Button */}
        <motion.button
          onClick={() => handleVoteClick('upvote')}
          disabled={isCurrentlyLoading}
          className={`
            ${sizeClasses[size]}
            flex items-center gap-1 rounded-lg border transition-all duration-200 font-medium
            ${isUpvoted 
              ? 'border-green-300 text-green-700 hover:bg-green-50' 
              : 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-green-300 hover:text-green-600'
            }
            ${isCurrentlyLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            ${flash === 'up' ? 'scale-110 border-green-400 text-green-600' : ''}
          `}
          whileHover={{ scale: isCurrentlyLoading ? 1 : 1.05 }}
          whileTap={{ scale: isCurrentlyLoading ? 1 : 0.95 }}
        >
          <motion.svg
            className={iconSizeClasses[size]}
            fill="currentColor"
            viewBox="0 0 20 20"
            animate={flash === 'up' ? { rotate: [0, -10, 10, 0] } : {}}
            transition={{ duration: 0.2 }}
          >
            <path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" />
          </motion.svg>
          {showCounts && (
            <span className="font-medium">{upvotes}</span>
          )}
        </motion.button>
        
        {/* Downvote Button */}
        <motion.button
          onClick={() => handleVoteClick('downvote')}
          disabled={isCurrentlyLoading}
          className={`
            ${sizeClasses[size]}
            flex items-center gap-1 rounded-lg border transition-all duration-200 font-medium
            ${isDownvoted 
              ? 'border-red-300 text-red-700 hover:bg-red-50' 
              : 'border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-red-300 hover:text-red-600'
            }
            ${isCurrentlyLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
            ${flash === 'down' ? 'scale-110 border-red-400 text-red-600' : ''}
          `}
          whileHover={{ scale: isCurrentlyLoading ? 1 : 1.05 }}
          whileTap={{ scale: isCurrentlyLoading ? 1 : 0.95 }}
        >
          <motion.svg
            className={iconSizeClasses[size]}
            fill="currentColor"
            viewBox="0 0 20 20"
            animate={flash === 'down' ? { rotate: [0, 10, -10, 0] } : {}}
            transition={{ duration: 0.2 }}
          >
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </motion.svg>
          {showCounts && (
            <span className="font-medium">{downvotes}</span>
          )}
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
  );
}

// Convenience components for different entity types
export function ArticleVoteButton(props: Omit<GlobalVoteButtonProps, 'entityType'>) {
  return <GlobalVoteButton {...props} entityType="article" />;
}

export function DiscussionVoteButton(props: Omit<GlobalVoteButtonProps, 'entityType'>) {
  return <GlobalVoteButton {...props} entityType="discussion" />;
}

export function CommentVoteButton(props: Omit<GlobalVoteButtonProps, 'entityType'>) {
  return <GlobalVoteButton {...props} entityType="comment" />;
}

export function UserQuestionVoteButton(props: Omit<GlobalVoteButtonProps, 'entityType'>) {
  return <GlobalVoteButton {...props} entityType="user-question" />;
}

export function UserReplyVoteButton(props: Omit<GlobalVoteButtonProps, 'entityType'>) {
  return <GlobalVoteButton {...props} entityType="user-reply" />;
}
