import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useUserReplyVote } from '@/hooks/use-user-reply-vote'
import { useCommentVote } from '@/hooks/use-comment-vote'
import { useAuthNotification } from '@/hooks/use-auth-notification'
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons'

type VoteSource = 'discussion' | 'home'

type Props = {
  replyId: string
  /** `discussion` = `user_discussion_replies` (user-reply-votes API). `home` = article `comments` table (comment-votes API). */
  voteSource?: VoteSource
  initialUpvotes: number
  initialDownvotes: number
  onVoteUpdate: (newCounts: { upvotes: number; downvotes: number }) => void
}

function DiscussionReplyVoteButtonsInner({
  replyId,
  initialUpvotes,
  initialDownvotes,
  onVoteUpdate,
}: Omit<Props, 'voteSource'>) {
  const { upvotes, downvotes, userVote, handleVote } = useUserReplyVote(
    replyId,
    initialUpvotes,
    initialDownvotes
  )
  const { handleAuthAction } = useAuthNotification()
  const [flash, setFlash] = useState('')

  const handleVoteClick = useCallback(
    async (voteType: 'upvote' | 'downvote') => {
      const canProceed = handleAuthAction('vote', () => {})
      if (!canProceed) return

      setFlash(voteType === 'upvote' ? 'up' : 'down')
      setTimeout(() => setFlash(''), 200)

      const newCounts = await handleVote(voteType)
      if (newCounts) onVoteUpdate(newCounts)
    },
    [handleAuthAction, handleVote, onVoteUpdate]
  )

  const isUpvoted = userVote === 'upvote'
  const isDownvoted = userVote === 'downvote'

  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          onClick={() => handleVoteClick('upvote')}
          animate={{
            scale: flash === 'up' ? 1.1 : 1,
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isUpvoted ? 'text-green-600 dark:text-green-500' : 'text-gray-600 hover:text-green-600 dark:text-muted-foreground dark:hover:text-green-500'}`}
        >
          <VoteUpIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{upvotes}</span>
        </motion.button>
        <motion.button
          type="button"
          onClick={() => handleVoteClick('downvote')}
          animate={{
            scale: flash === 'down' ? 1.1 : 1,
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isDownvoted ? 'text-red-600 dark:text-red-500' : 'text-gray-600 hover:text-red-600 dark:text-muted-foreground dark:hover:text-red-500'}`}
        >
          <VoteDownIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{downvotes}</span>
        </motion.button>
      </div>
    </>
  )
}

/** Same UI as discussion votes but uses `/api/comment-votes` (article comment IDs from merged home comments). */
function HomeCommentReplyVoteButtonsInner({
  replyId: commentId,
  initialUpvotes,
  initialDownvotes,
  onVoteUpdate,
}: Omit<Props, 'voteSource'>) {
  const { upvotes, downvotes, userVote, applyVote } = useCommentVote(
    commentId,
    initialUpvotes,
    initialDownvotes
  )
  const { handleAuthAction } = useAuthNotification()
  const [flash, setFlash] = useState('')

  const handleVoteClick = useCallback(
    async (voteType: 'upvote' | 'downvote') => {
      const canProceed = handleAuthAction('vote', () => {})
      if (!canProceed) return

      setFlash(voteType === 'upvote' ? 'up' : 'down')
      setTimeout(() => setFlash(''), 200)

      const value = voteType === 'upvote' ? (1 as const) : (-1 as const)
      const newCounts = await applyVote(value)
      if (newCounts) onVoteUpdate(newCounts)
    },
    [applyVote, handleAuthAction, onVoteUpdate]
  )

  const isUpvoted = userVote === 1
  const isDownvoted = userVote === -1

  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          onClick={() => handleVoteClick('upvote')}
          animate={{
            scale: flash === 'up' ? 1.1 : 1,
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isUpvoted ? 'text-green-600 dark:text-green-500' : 'text-gray-600 hover:text-green-600 dark:text-muted-foreground dark:hover:text-green-500'}`}
        >
          <VoteUpIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{upvotes}</span>
        </motion.button>
        <motion.button
          type="button"
          onClick={() => handleVoteClick('downvote')}
          animate={{
            scale: flash === 'down' ? 1.1 : 1,
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isDownvoted ? 'text-red-600 dark:text-red-500' : 'text-gray-600 hover:text-red-600 dark:text-muted-foreground dark:hover:text-red-500'}`}
        >
          <VoteDownIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{downvotes}</span>
        </motion.button>
      </div>
    </>
  )
}

export function UserReplyVoteButtons({
  replyId,
  voteSource = 'discussion',
  initialUpvotes,
  initialDownvotes,
  onVoteUpdate,
}: Props) {
  if (voteSource === 'home') {
    return (
      <HomeCommentReplyVoteButtonsInner
        replyId={replyId}
        initialUpvotes={initialUpvotes}
        initialDownvotes={initialDownvotes}
        onVoteUpdate={onVoteUpdate}
      />
    )
  }
  return (
    <DiscussionReplyVoteButtonsInner
      replyId={replyId}
      initialUpvotes={initialUpvotes}
      initialDownvotes={initialDownvotes}
      onVoteUpdate={onVoteUpdate}
    />
  )
}
