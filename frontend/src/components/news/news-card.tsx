'use client'

import { motion, AnimatePresence } from 'framer-motion'
import { formatTimeAgo, safeRender, cn } from '@/lib/utils'
import { iconActionMuted } from '@/lib/icon-action-classes'
import { Button, submitButtonClassName } from '@/components/ui/button'
import { useGlobalVote } from '@/hooks/use-global-vote'
import { useAuthSafe, useClerkSafe, useUserSafe } from '@/hooks/use-auth-safe'
import { useUserPreferences } from '@/hooks/use-user-preferences'
import { generateApiUserId } from '@/lib/user-id-manager'
import toast from 'react-hot-toast'
import { useState, useEffect, useRef } from 'react'
import { useScrollIntoViewWhenToggled } from '@/hooks/use-scroll-into-view-when-toggled'
import { Send, Pencil, Trash2, X, Check, Flag, Reply, ThumbsUp, ThumbsDown } from 'lucide-react'
import { SocialShareCompact } from '@/components/ui/social-share'
import { UserReplyVoteButtons } from '@/components/ui/user-reply-vote-buttons'
import { mergeArticleDiscussionThread } from '@/lib/article-discussion-thread-merge'
import Link from 'next/link'
import { isPlainEnter } from '@/lib/keyboard-submit'
import { usePathname } from 'next/navigation'
import { useAuthNotification } from '@/hooks/use-auth-notification'
import { DiscussionPrompt } from '@/components/ui/discussion-prompt'
import { ConfirmationModal } from '@/components/ui/confirmation-modal'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons'
import { RepliedToAttribution } from '@/components/discussion/replied-to-attribution'
import { DiscussionAuthorAvatar } from '@/components/discussion/discussion-author-avatar'
import {
  discussionReplyComposerClass,
  discussionReplyTextareaClass,
  discussionReplyFormActionsClass,
  discussionReplyCancelButtonClass,
  discussionReplyThreadRowClass,
} from '@/components/discussion/discussion-reply-ui'

const MotionVoteUpIcon = motion.create(VoteUpIcon)
const MotionVoteDownIcon = motion.create(VoteDownIcon)

// Helper function to clean author name by removing political affiliation suffix
const cleanAuthorName = (author: string | undefined) => {
  if (!author) return 'Anonymous';
  // Remove anything after the first | (political affiliation)
  return author.split('|')[0];
};

/** Root comments plus all nested replies (matches discussion thread size). */
function countDiscussionNodes(nodes: any[] | undefined): number {
  if (!nodes?.length) return 0;
  let n = 0;
  for (const node of nodes) {
    n += 1;
    if (node.replies?.length) {
      n += countDiscussionNodes(node.replies);
    }
  }
  return n;
}

async function fetchVoteCountsForMergedThread(
  nodes: any[],
  votesObj: Record<string, { upvotes: number; downvotes: number }>
): Promise<void> {
  await Promise.all(
    nodes.map(async (node: any) => {
      const isDiscussion = node.source === 'discussion'
      if (isDiscussion) {
        const resp = await fetch(`/api/user-reply-votes/${node.id}`)
        if (resp.ok) {
          const v = await resp.json()
          votesObj[node.id] = { upvotes: v.upvotes || 0, downvotes: v.downvotes || 0 }
        } else {
          votesObj[node.id] = { upvotes: 0, downvotes: 0 }
        }
      } else {
        const resp = await fetch(`/api/comment-votes?commentId=${node.id}`)
        if (resp.ok) {
          const v = await resp.json()
          votesObj[node.id] = { upvotes: v.upvotes || 0, downvotes: v.downvotes || 0 }
        } else {
          votesObj[node.id] = { upvotes: 0, downvotes: 0 }
        }
      }
      if (node.replies?.length) {
        await fetchVoteCountsForMergedThread(node.replies, votesObj)
      }
    })
  )
}

// Recursive component for rendering nested replies in news cards
function NewsReplyComponent({ 
  reply, 
  replyingTo, 
  setReplyingTo, 
  replyContent, 
  setReplyContent, 
  handleSubmitReply, 
  isSubmittingReply, 
  handleCancelReply, 
  commentVotes, 
  setCommentVotes,
  isSignedIn,
  user,
  handleDeleteComment,
  reportReturnTo,
}: {
  reply: any;
  replyingTo: string | null;
  setReplyingTo: (id: string | null) => void;
  replyContent: string;
  setReplyContent: (content: string) => void;
  handleSubmitReply: (e?: React.FormEvent) => void | Promise<void>;
  isSubmittingReply: boolean;
  handleCancelReply: () => void;
  commentVotes: Record<string, { upvotes: number; downvotes: number }>;
  setCommentVotes: (updater: (prev: Record<string, { upvotes: number; downvotes: number }>) => Record<string, { upvotes: number; downvotes: number }>) => void;
  isSignedIn: boolean;
  user: any;
  handleDeleteComment: (id: string, source?: 'home' | 'discussion') => void;
  /** Current page path for report "back" navigation */
  reportReturnTo: string;
}) {
  const displayName = safeRender(cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous');
  const authorUserId =
    reply.userId || reply.user_id || reply.user?.id;

  return (
    <div className={discussionReplyThreadRowClass}>
      <div className="flex items-start gap-1.5">
        <DiscussionAuthorAvatar
          displayName={displayName}
          authorUserId={authorUserId}
          authorImageUrl={reply.authorImageUrl}
          size="sm"
        />
        <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between mb-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 pr-1 font-semibold text-xs text-gray-600">
            {displayName}
          </span>
          {reply.parent && (
            <RepliedToAttribution
              className="ml-1 mr-2"
              parentDisplayName={safeRender(
                cleanAuthorName(reply.parent.author) || reply.parent.user?.username || 'Unknown'
              )}
            />
          )}
        </div>
        <div className="flex items-center">
          <span className="text-xs text-gray-500 mr-2">
            {formatTimeAgo(reply.createdAt ? new Date(reply.createdAt) : new Date())}
          </span>
          {isSignedIn && reply.userId === user?.id && (
            <button
              onClick={() =>
                handleDeleteComment(reply.id, reply.source === 'discussion' ? 'discussion' : 'home')
              }
              className={cn('rounded p-1 transition-colors', iconActionMuted)}
              aria-label="Delete reply"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
      <p className="text-gray-700 mb-3">{safeRender(reply.content)}</p>
      
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <UserReplyVoteButtons
            replyId={reply.id}
            voteSource={reply.source === 'discussion' ? 'discussion' : 'home'}
            initialUpvotes={commentVotes[reply.id]?.upvotes || 0}
            initialDownvotes={commentVotes[reply.id]?.downvotes || 0}
            onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [reply.id]: newCounts }))}
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              // Redirect to report page with query parameters
              const params = new URLSearchParams({
                questionId: reply.id,
                username: safeRender(cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous'),
                content: safeRender(reply.content),
                type: 'reply',
                returnTo: reportReturnTo,
              });

              window.location.href = `/report?${params.toString()}`;
            }}
            className={cn('rounded p-1 transition-colors', iconActionMuted)}
            aria-label="Report reply"
          >
            <Flag size={12} />
          </button>
          {isSignedIn && (
            <button
              onClick={() => setReplyingTo(reply.id)}
              className="text-blue-600 hover:text-blue-800 text-sm flex items-center"
            >
              <Reply className="w-3 h-3 mr-1" />
              Reply
            </button>
          )}
        </div>
      </div>

      {/* Reply form for this reply */}
      {replyingTo === reply.id && (
        <form onSubmit={handleSubmitReply} className={cn('mt-2', discussionReplyComposerClass)}>
          <textarea
            ref={(el) => {
              if (el && replyingTo === reply.id) {
                el.focus();
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }}
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            onKeyDown={(e) => {
              if (!isPlainEnter(e)) return;
              e.preventDefault();
              handleSubmitReply(e);
            }}
            placeholder="Write a reply..."
            className={discussionReplyTextareaClass}
            rows={3}
          />
          <div className={discussionReplyFormActionsClass}>
            <button type="button" onClick={handleCancelReply} className={discussionReplyCancelButtonClass}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingReply || !replyContent.trim()}
              className={cn(submitButtonClassName, 'px-4 py-2 text-sm h-auto min-h-9 rounded-lg')}
            >
              {isSubmittingReply ? 'Posting...' : 'Post Reply'}
            </button>
          </div>
        </form>
      )}

      {/* Nested replies */}
      {reply.replies && reply.replies.length > 0 && (
        <div className="mt-3 space-y-4 border-l-2 border-gray-200 pl-3 dark:border-border">
          {reply.replies.map((nestedReply: any) => (
            <NewsReplyComponent
              key={nestedReply.id}
              reply={nestedReply}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              replyContent={replyContent}
              setReplyContent={setReplyContent}
              handleSubmitReply={handleSubmitReply}
              isSubmittingReply={isSubmittingReply}
              handleCancelReply={handleCancelReply}
              commentVotes={commentVotes}
              setCommentVotes={setCommentVotes}
              isSignedIn={isSignedIn}
              user={user}
              handleDeleteComment={handleDeleteComment}
              reportReturnTo={reportReturnTo}
            />
          ))}
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

interface NewsCardProps {
  title: string
  content: string
  source: string
  url: string
  publishedAt: string
  upvotes: number
  downvotes: number
  id?: string
  imageUrl?: string
  onVoteUpdate: (postId: string, newCounts: { upvotes: number; downvotes: number }) => void
}

export function NewsCard({
  title,
  content,
  source,
  url,
  publishedAt,
  upvotes: initialUpvotes,
  downvotes: initialDownvotes,
  id,
  imageUrl,
  onVoteUpdate,
}: NewsCardProps) {
  // UI State for comments and interactions
  const [showComments, setShowComments] = useState(false)
  const cardRootRef = useRef<HTMLDivElement>(null)
  useScrollIntoViewWhenToggled(showComments, cardRootRef, { delayMs: 100 })
  const [comments, setComments] = useState<any[]>([])
  const [commentInput, setCommentInput] = useState('')
  const [commentLoading, setCommentLoading] = useState(false)
  const [commentError, setCommentError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [flash, setFlash] = useState('')
  const [commentVotes, setCommentVotes] = useState<Record<string, { upvotes: number; downvotes: number }>>({})
  const [showDiscussionPrompt, setShowDiscussionPrompt] = useState(false)
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    type: 'discussion' | 'comment' | 'user-question' | 'user-answer' | null;
    id: string | null;
    commentId?: string | null;
    deleteSource?: 'home' | 'discussion' | null;
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: null,
    id: null,
    commentId: null,
    deleteSource: null,
    title: '',
    message: ''
  })
  const [isDeleting, setIsDeleting] = useState(false)
  const [dontShowDiscussionPrompt, setDontShowDiscussionPrompt] = useState(false)
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)
  const [newComment, setNewComment] = useState('')
  const [isInterested, setIsInterested] = useState<boolean | null>(null)
  const [interestLoading, setInterestLoading] = useState(false)
  const [isCreatingPrivate, setIsCreatingPrivate] = useState(false)
  const [createdPrivateCode, setCreatedPrivateCode] = useState<string | null>(null)
  const { isSignedIn, getToken } = useAuthSafe()
  const { user } = useUserSafe()
  const { session } = useClerkSafe()
  const pathname = usePathname() || '/'
  const { preferences, setPreference, getPreference, affiliationPrefsPending } = useUserPreferences()
  const { handleAuthAction } = useAuthNotification()
  const { upvotes, downvotes, isUpvoted, isDownvoted, handleVote } = useGlobalVote({
    entityId: id || '',
    entityType: 'article',
    initialUpvotes,
    initialDownvotes,
  })

  // NO LOCAL STATE - Server-side only

  useEffect(() => {
    if (id) {
      fetchComments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (showComments && id) {
      fetchComments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showComments, id]);

  // Load user interest status
  useEffect(() => {
    if (id && isSignedIn && user?.id) {
      loadInterestStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isSignedIn, user?.id]);

  // Load user preference for discussion prompt
  useEffect(() => {
    const savedPreference = getPreference('dontShowDiscussionPrompt', 'false');
    setDontShowDiscussionPrompt(savedPreference === 'true');
  }, [getPreference]);


  const fetchComments = async () => {
    if (!id) return
    setCommentLoading(true)
    setCommentError('')
    try {
      const res = await fetch(`/api/comments/post/${id}`)
      if (!res.ok) throw new Error('Failed to fetch comments')
      const data = await res.json()
      const homeComments = data.comments || data || []

      let merged = homeComments

      const findRes = await fetch(
        `/api/discussions/find-by-article?articleId=${encodeURIComponent(id)}`
      )
      if (findRes.ok) {
        const findData = await findRes.json()
        const discussion = findData.discussion
        if (discussion?.id) {
          let discussionReplies: any[] = []
          const urRes = await fetch(
            `/api/discussions/user-replies?discussionId=${discussion.id}`
          )
          if (urRes.ok) {
            const urData = await urRes.json()
            discussionReplies = urData.replies || []
          }
          const isPrivate = discussion.is_private === true
          merged = mergeArticleDiscussionThread({
            supabaseHomeComments: homeComments,
            discussionRepliesFromApi: discussionReplies,
            mergeHomeComments: !isPrivate,
          })
        }
      }

      setComments(merged)
      const votesObj: Record<string, { upvotes: number; downvotes: number }> = {}
      await fetchVoteCountsForMergedThread(merged, votesObj)
      setCommentVotes(votesObj)
    } catch (err: any) {
      setCommentError(err.message || 'Failed to fetch comments')
    } finally {
      setCommentLoading(false)
    }
  }

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!commentInput.trim()) return
    setSubmitting(true)
    setCommentError('')
    
    // Get username from Clerk user data
    let username = 'Anonymous';
    if (user?.username) {
      username = user.username;
    } else if (user?.firstName && user?.lastName) {
      username = `${user.firstName} ${user.lastName}`;
    } else if (user?.firstName) {
      username = user.firstName;
    } else if (user?.emailAddresses?.[0]?.emailAddress) {
      username = user.emailAddresses[0].emailAddress.split('@')[0];
    }
    
    // Get user's political affiliation from Supabase preferences
    const politicalAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
    
    // Create optimistic comment for immediate display
    const optimisticComment = {
      id: 'temp-' + Date.now(),
      content: commentInput,
      createdAt: new Date().toISOString(),
      author: `${username}|${politicalAffiliation}`,
      upvotes: 0,
      downvotes: 0,
      replies: [],
      user: {
        politicalAffiliation: politicalAffiliation,
      },
    };
    
    // Add optimistic comment immediately
    setComments(prev => [...prev, optimisticComment]);
    setCommentVotes(prev => ({
      ...prev,
      [optimisticComment.id]: { upvotes: 0, downvotes: 0 }
    }));
    
    const commentToSubmit = commentInput;
    setCommentInput('');
    
    try {
      const res = await fetch(`/api/comments/post/${id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          content: commentToSubmit,
          author: username,
          politicalAffiliation: politicalAffiliation
        }),
      })
      if (!res.ok) throw new Error('Failed to post comment')
      
      const newComment = await res.json();
      
      // Replace optimistic comment with real one
      setComments(prev => prev.map(c => 
        c.id === optimisticComment.id ? newComment.comment : c
      ));
      
      toast.success('Comment posted!')
    } catch (err: any) {
      // Remove optimistic comment on error
      setComments(prev => prev.filter(c => c.id !== optimisticComment.id));
      setCommentVotes(prev => {
        const newVotes = { ...prev };
        delete newVotes[optimisticComment.id];
        return newVotes;
      });
      setCommentError(err.message || 'Failed to post comment')
    } finally {
      setSubmitting(false)
    }
  }

  const handleInlineCommentSubmit = async () => {
    if (!newComment.trim()) {
      return
    }
    
    const canProceed = handleAuthAction('comment', () => {
      // This will only run if user is signed in
    });
    
    if (!canProceed) {
      return;
    }
    setCommentLoading(true)
    setCommentError('')
    try {
      const token = await getToken()
      
      // Get username from Clerk user data
      let username = 'Anonymous';
      if (user?.username) {
        username = user.username;
      } else if (user?.firstName && user?.lastName) {
        username = `${user.firstName} ${user.lastName}`;
      } else if (user?.firstName) {
        username = user.firstName;
      } else if (user?.emailAddresses?.[0]?.emailAddress) {
        username = user.emailAddresses[0].emailAddress.split('@')[0];
      }
      
      const res = await fetch(`/api/comments/post/${id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          content: newComment,
          author: username
        }),
      })
      if (!res.ok) throw new Error('Failed to post comment')
      
      const responseData = await res.json();
      
      setNewComment('')
      await fetchComments()
      toast.success('Comment posted!')
      
      // Show discussion prompt after successful comment (if user hasn't opted out)
      // Check Supabase preferences directly to ensure we have the most up-to-date preference
      const shouldNotShowPrompt = getPreference('dontShowDiscussionPrompt', 'false') === 'true';
      if (!shouldNotShowPrompt) {
        setTimeout(() => {
          setShowDiscussionPrompt(true)
        }, 1000)
      }
    } catch (err: any) {
      setCommentError(err.message || 'Failed to post comment')
    } finally {
      setCommentLoading(false)
    }
  }

  const handleJoinDiscussion = async () => {
    const canProceed = handleAuthAction('join discussion', () => {
      // This will only run if user is signed in
    });
    
    if (!canProceed) {
      return;
    }
    
    try {
      
      const token = await getToken()

      
      // Use centralized user ID manager for consistent user identification
      const persistentUserId = generateApiUserId(user?.id, isSignedIn);
      
      // First, try to create or get the global discussion for this article
      const discussionResponse = await fetch(`/api/discussions/user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'x-persistent-user-id': persistentUserId
        },
        body: JSON.stringify({
          title: title,
          content: `Discussion about: ${title}`,
          type: 'ARTICLE',
          articleId: id,
          persistentUserId: persistentUserId,
          articleSource: source // Pass the source as the author
        }),
      })


      let discussionId = null;

      if (discussionResponse.ok) {
        const discussionData = await discussionResponse.json();
        discussionId = discussionData.discussion?.id || discussionData.id;
        
        // Now join the discussion as a participant
        const joinResponse = await fetch(`/api/discussions/participants`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'x-persistent-user-id': persistentUserId
          },
          body: JSON.stringify({
            discussionId: discussionId
          }),
        });
        
        if (joinResponse.ok) {
        } else {
        }
      } else {
        const errorText = await discussionResponse.text();
      }

      // Navigate to the specific discussion page
      if (discussionId) {
        window.location.href = `/discussions/${discussionId}`
      } else {
        // Fallback: navigate to discussions page with article filter
        window.location.href = `/discussions?id=${id}&article=${encodeURIComponent(title)}`
      }
    } catch (error) {
      // Fallback: just navigate
      window.location.href = `/discussions?id=${id}&article=${encodeURIComponent(title)}`
    }
  }

  const handleCreatePrivateDiscussion = async () => {
    const canProceed = handleAuthAction('join discussion', () => {
      // This will only run if user is signed in
    });
    
    if (!canProceed || isCreatingPrivate) {
      return;
    }
    
    setIsCreatingPrivate(true);
    
    try {
      const token = await getToken();
      
      const response = await fetch('/api/discussions/private/create-article', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          articleId: id,
          articleTitle: title,
          articleSource: source,
          userId: user?.id || null,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setCreatedPrivateCode(data.privateCode);
        toast.success('Private discussion created! Share the code to invite others.');
        
        // Navigate to the private discussion after a short delay
        setTimeout(() => {
          if (data.discussion?.id) {
            window.location.href = `/discussions/${data.discussion.id}${user?.id ? `?userId=${encodeURIComponent(user.id)}` : ''}`;
          }
        }, 2000);
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to create private discussion');
      }
    } catch (error) {
      console.error('Error creating private discussion:', error);
      toast.error('Error creating private discussion');
    } finally {
      setIsCreatingPrivate(false);
    }
  };

  const handleDontShowAgain = () => {
    setDontShowDiscussionPrompt(true);
    setPreference('dontShowDiscussionPrompt', 'true');
    setShowDiscussionPrompt(false);
  }

  const loadInterestStatus = async () => {
    if (!id) return;
    
    try {
      const userId = generateApiUserId(user?.id, isSignedIn);
      const response = await fetch(`/api/user-interests?userId=${userId}`);
      if (response.ok) {
        const data = await response.json();
        const interest = data.interests?.find((i: any) => i.article_id === id);
        setIsInterested(interest?.interested ?? null);
      }
    } catch (error) {
    }
  }

  const handleInterestClick = async (interested: boolean) => {
    if (!id || interestLoading) return;
    
    // Require sign-in for interest tracking
    if (!isSignedIn) {
      handleAuthAction('interact', () => handleInterestClick(interested));
      return;
    }

    setInterestLoading(true);
    const previousInterest = isInterested;
    
    // Optimistic update
    setIsInterested(interested);

    try {
      const userId = generateApiUserId(user?.id, isSignedIn);
      const response = await fetch('/api/user-interests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          articleId: id,
          interested: interested,
          userId: userId
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save interest');
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('politix-xp-refresh'));
      }

      toast.success(interested ? 'Added to your interests!' : 'Removed from interests');
    } catch (error) {
      // Revert optimistic update
      setIsInterested(previousInterest);
      toast.error('Failed to save interest. Please try again.');
    } finally {
      setInterestLoading(false);
    }
  }

  const handleReply = (commentId: string) => {
    setReplyingTo(commentId);
    setReplyContent('');
  }

  const handleCancelReply = () => {
    setReplyingTo(null);
    setReplyContent('');
  }

  const handleSubmitReply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!replyingTo || !replyContent.trim()) return;

    setIsSubmittingReply(true);
    
    // Get username from Clerk user data
    let username = 'Anonymous';
    if (user?.username) {
      username = user.username;
    } else if (user?.firstName && user?.lastName) {
      username = `${user.firstName} ${user.lastName}`;
    } else if (user?.firstName) {
      username = user.firstName;
    } else if (user?.emailAddresses?.[0]?.emailAddress) {
      username = user.emailAddresses[0].emailAddress.split('@')[0];
    }
    
    // Get user's political affiliation from Supabase preferences
    const politicalAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
    
    // Create optimistic reply
    const optimisticReply = {
      id: 'temp-reply-' + Date.now(),
      content: replyContent,
      createdAt: new Date().toISOString(),
      author: `${username}|${politicalAffiliation}`,
      upvotes: 0,
      downvotes: 0,
      parent_id: replyingTo,
      user: {
        politicalAffiliation: politicalAffiliation,
      },
    };
    
    // Add optimistic reply immediately
    setComments(prev => prev.map(comment => {
      if (comment.id === replyingTo) {
        return {
          ...comment,
          replies: [...(comment.replies || []), optimisticReply]
        };
      }
      return comment;
    }));
    
    setCommentVotes(prev => ({
      ...prev,
      [optimisticReply.id]: { upvotes: 0, downvotes: 0 }
    }));
    
    const replyToSubmit = replyContent;
    const parentCommentId = replyingTo;
    setReplyingTo(null);
    setReplyContent('');
    
    try {
      
      const res = await fetch(`/api/comments/reply/${parentCommentId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          content: replyToSubmit,
          author: username,
          politicalAffiliation: politicalAffiliation
        }),
      });

      if (res.ok) {
        const newReply = await res.json();
        
        // Replace optimistic reply with real one
        setComments(prev => prev.map(comment => {
          if (comment.id === parentCommentId) {
            return {
              ...comment,
              replies: comment.replies?.map((reply: any) => 
                reply.id === optimisticReply.id ? newReply.reply : reply
              ) || []
            };
          }
          return comment;
        }));
        
        toast.success('Reply posted!');
      } else {
        throw new Error('Failed to post reply');
      }
    } catch (error) {
      
      // Remove optimistic reply on error
      setComments(prev => prev.map(comment => {
        if (comment.id === parentCommentId) {
          return {
            ...comment,
            replies: comment.replies?.filter((reply: any) => reply.id !== optimisticReply.id) || []
          };
        }
        return comment;
      }));
      
      setCommentVotes(prev => {
        const newVotes = { ...prev };
        delete newVotes[optimisticReply.id];
        return newVotes;
      });
      
      toast.error('Failed to post reply. Please try again.');
    } finally {
      setIsSubmittingReply(false);
    }
  }

  // Find the top comment (most upvotes)
  const topComment = comments.length
    ? [...comments].sort((a, b) => {
        const aVotes = commentVotes[a.id]?.upvotes || 0
        const bVotes = commentVotes[b.id]?.upvotes || 0
        return bVotes - aVotes
      })[0]
    : null

  const handleVoteClick = async (voteType: 'upvote' | 'downvote') => {
    const canProceed = handleAuthAction('vote', () => {
      // This will only run if user is signed in
    });
    
    if (!canProceed) {
      return;
    }
    
    setFlash(voteType === 'upvote' ? 'up' : 'down')
    setTimeout(() => setFlash(''), 350)
    
    await handleVote(voteType)
  }

  // Update parent component when vote counts change
  useEffect(() => {
    if (id) {
      onVoteUpdate(id, { upvotes, downvotes })
    }
  }, [upvotes, downvotes, id, onVoteUpdate])

  const handleDeleteComment = (commentId: string, source: 'home' | 'discussion' = 'home') => {
    setConfirmationModal({
      isOpen: true,
      type: 'comment',
      id: commentId,
      commentId: commentId,
      deleteSource: source,
      title: 'Delete Comment',
      message: 'Are you sure you want to delete this comment?'
    });
  };


  const confirmDeleteComment = async () => {
    if (!confirmationModal.commentId) return;
    
    setIsDeleting(true);
    try {
      const cid = confirmationModal.commentId
      const src = confirmationModal.deleteSource ?? 'home'

      if (src === 'discussion') {
        if (!user?.id) {
          throw new Error('You must be signed in to delete this reply');
        }
        const res = await fetch(
          `/api/discussions/user-replies?replyId=${encodeURIComponent(cid)}&userId=${encodeURIComponent(user.id)}`,
          { method: 'DELETE' }
        );
        if (!res.ok) throw new Error('Failed to delete reply');
      } else {
        const token = await getToken();
        const res = await fetch(`/api/comments/${cid}`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) throw new Error('Failed to delete comment');
      }

      await fetchComments();
      toast.success('Comment deleted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete comment');
    } finally {
      setIsDeleting(false);
      setConfirmationModal({ 
        isOpen: false, 
        type: null,
        id: null,
        commentId: null,
        deleteSource: null,
        title: '',
        message: ''
      });
    }
  };

  return (
    <>
      <motion.div
        ref={cardRootRef}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-lg shadow-lg overflow-hidden w-full max-w-full"
      >
      {/* Image Preview - temporarily removed */}
      {/* {imageUrl && imageUrl !== 'null' && imageUrl.trim() !== '' && (
        <div className="w-full overflow-hidden rounded-t-lg">
          <img 
            src={imageUrl} 
            alt={title}
            className="w-full h-48 object-cover hover:scale-105 transition-transform duration-300 cursor-pointer"
            onClick={() => window.open(url, '_blank')}
            onError={(e) => {
              // Hide image if it fails to load
              e.currentTarget.style.display = 'none';
            }}
            onLoad={() => {
              // Image loaded successfully
            }}
          />
        </div>
      )} */}
      
      <div className="p-2 sm:p-3 md:p-6 space-y-1.5 sm:space-y-2 md:space-y-4">
      <div className="flex items-start justify-between gap-1.5 sm:gap-2 md:gap-4">
        <div className="space-y-1 sm:space-y-2 md:space-y-3 flex-1 min-w-0 pr-1 sm:pr-2">
          <h3 className="text-sm sm:text-base md:text-2xl font-bold leading-tight break-words line-clamp-2 sm:line-clamp-3">{title}</h3>
          {content && content.trim() && (
            <p className="text-gray-600 text-xs sm:text-sm leading-relaxed line-clamp-2 sm:line-clamp-3">{content}</p>
          )}
          <div className="flex items-center space-x-1.5 sm:space-x-2 flex-wrap">
            <div className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 bg-muted rounded-full flex items-center justify-center text-[10px] sm:text-xs font-bold flex-shrink-0">
              {source.charAt(0)}
            </div>
            <p className="text-[10px] sm:text-xs md:text-sm text-muted-foreground">
              <span className="hidden md:inline">{source} • </span>{publishedAt ? formatTimeAgo(publishedAt) : 'Unknown date'}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-center space-y-0.5 sm:space-y-1 md:space-y-2 flex-shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleVoteClick('upvote')}
            className={`hover:bg-gray-100 dark:hover:bg-gray-150 transition-colors p-1 sm:p-2 flex items-center gap-1 ${isUpvoted ? 'text-green-600 dark:text-green-500' : 'text-gray-600 dark:text-muted-foreground'}`}
          >
            <MotionVoteUpIcon
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
              animate={{ scale: flash === 'up' ? 1.1 : 1 }}
              transition={{ scale: { duration: 0.15 } }}
            />
            <span className="text-xs sm:text-sm font-medium tabular-nums">{upvotes}</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleVoteClick('downvote')}
            className={`hover:bg-gray-100 dark:hover:bg-gray-150 transition-colors p-1 sm:p-2 flex items-center gap-1 ${isDownvoted ? 'text-red-600 dark:text-red-500' : 'text-gray-600 dark:text-muted-foreground'}`}
          >
            <MotionVoteDownIcon
              className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
              animate={{ scale: flash === 'down' ? 1.1 : 1 }}
              transition={{ scale: { duration: 0.15 } }}
            />
            <span className="text-xs sm:text-sm font-medium tabular-nums">{downvotes}</span>
          </Button>
        </div>
      </div>
      
      {/* Top Comment Preview (moved here) */}
      {topComment && (commentVotes[topComment.id]?.upvotes || 0) > 0 && (
        <div className="mb-2 p-2 sm:p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <div className="flex items-center gap-2 mb-1">
            <DiscussionAuthorAvatar
              displayName={safeRender(cleanAuthorName(topComment.author) || topComment.user?.username || 'Anonymous')}
              authorUserId={topComment.userId || topComment.user_id || topComment.user?.id}
              authorImageUrl={(topComment as { authorImageUrl?: string | null }).authorImageUrl}
              size="sm"
            />
            <span className="font-semibold text-xs text-gray-700">
              {safeRender(cleanAuthorName(topComment.author) || topComment.user?.username || 'Anonymous')}
            </span>
            <span className="ml-auto px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-semibold uppercase tracking-wide shrink-0">Top Comment</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-sm text-gray-800 flex-1">{safeRender(topComment.content)}</div>
            <div className="flex items-center gap-2">
              <UserReplyVoteButtons
                replyId={topComment.id}
                voteSource={topComment.source === 'discussion' ? 'discussion' : 'home'}
                initialUpvotes={commentVotes[topComment.id]?.upvotes || 0}
                initialDownvotes={commentVotes[topComment.id]?.downvotes || 0}
                onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [topComment.id]: newCounts }))}
              />
              <button
                onClick={() => {
                  // Redirect to report page with query parameters
                  const params = new URLSearchParams({
                    questionId: topComment.id,
                    username: safeRender(topComment.author || topComment.user?.username || 'Anonymous'),
                    content: safeRender(topComment.content),
                    type: 'comment',
                    returnTo: pathname,
                  });

                  window.location.href = `/report?${params.toString()}`;
                }}
                className={cn('rounded p-1 transition-colors', iconActionMuted)}
                aria-label="Report comment"
              >
                <Flag size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline inline-block text-xs sm:text-sm mt-1 sm:mt-2"
      >
        Read more →
      </a>
      {/* Comments Section */}
      {id && (
        <>
          {/* Inline Comment Input */}
          <div className="mt-4 sm:mt-6 border-t pt-3 sm:pt-4 -mx-2 sm:mx-0 px-2 sm:px-0">
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 items-end">
            <div className="flex-1 min-w-0 w-full">
              <textarea
                placeholder="Share your thoughts on this article..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => {
                  if (!isPlainEnter(e)) return;
                  e.preventDefault();
                  handleInlineCommentSubmit();
                }}
                className="w-full p-2 sm:p-3 border border-input rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-primary bg-background text-foreground text-sm sm:text-base"
                rows={2}
              />
            </div>
            <Button
              type="button"
              variant="submit"
              onClick={handleInlineCommentSubmit}
              disabled={commentLoading || !newComment.trim()}
              className="px-2.5 md:px-4 py-1.5 md:py-2 text-[11px] md:text-base h-8 md:h-auto shrink-0 text-white"
            >
              {commentLoading ? 'Posting...' : (
                <svg className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                </svg>
              )}
            </Button>
          </div>
        </div>

        <div className="mt-4">
          {/* Recent Comments section temporarily removed */}

          <div className="flex gap-1 sm:gap-2 mb-2 items-center flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowComments((v) => !v)}
              className="text-[11px] sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2 h-7 sm:h-auto whitespace-nowrap"
            >
              {showComments ? 'Hide' : `Comments (${countDiscussionNodes(comments)})`}
            </Button>
            <div className="flex items-center gap-1 sm:gap-2">
              <Button
                onClick={handleJoinDiscussion}
                variant="outline"
                size="sm"
                className="text-[11px] sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2 h-7 sm:h-auto whitespace-nowrap"
              >
                Join Discussion
              </Button>
              <Button
                onClick={handleCreatePrivateDiscussion}
                variant="outline"
                size="sm"
                disabled={isCreatingPrivate}
                className="text-[11px] sm:text-sm px-2 sm:px-3 py-1.5 sm:py-2 h-7 sm:h-auto whitespace-nowrap border-purple-300 text-purple-700 hover:bg-purple-50 disabled:opacity-50"
              >
                {isCreatingPrivate ? 'Creating...' : 'Private Discussion'}
              </Button>
            </div>
            <div className="flex-shrink-0">
              <SocialShareCompact
                url={`/discussions?id=${id}&article=${encodeURIComponent(title)}`}
                title={title}
                description={content.substring(0, 100)}
              />
            </div>
          </div>
          
          {/* Private Code Display */}
          {createdPrivateCode && (
            <div className="mt-3 p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-purple-900">Private Discussion Code:</p>
                  <p className="text-2xl font-bold text-purple-600 mt-1">{createdPrivateCode}</p>
                  <p className="text-xs text-purple-700 mt-1">Share this code with others to join</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(createdPrivateCode);
                    toast.success('Code copied to clipboard!');
                  }}
                  className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Copy
                </button>
              </div>
            </div>
          )}
          
          {/* Interested? Button - Compact, below other buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 mb-3 sm:mb-4 mt-3 sm:mt-4 pt-2 sm:pt-3 border-t border-gray-200">
            <span className="text-[10px] sm:text-xs font-medium text-muted-foreground">Interested?</span>
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                onClick={() => handleInterestClick(true)}
                disabled={interestLoading}
                className={`flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-xs transition-all ${
                  isInterested === true
                    ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                title={isInterested === true ? 'You\'re interested' : 'Mark as interested'}
              >
                <ThumbsUp size={12} className={`sm:w-3.5 sm:h-3.5 ${isInterested === true ? 'fill-current' : ''}`} />
              </button>
              <button
                onClick={() => handleInterestClick(false)}
                disabled={interestLoading}
                className={`flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-xs transition-all ${
                  isInterested === false
                    ? 'bg-red-100 text-red-700 hover:bg-red-200'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                } disabled:opacity-50 disabled:cursor-not-allowed`}
                title={isInterested === false ? 'You\'re not interested' : 'Mark as not interested'}
              >
                <ThumbsDown size={12} className={`sm:w-3.5 sm:h-3.5 ${isInterested === false ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
          <AnimatePresence>
            {showComments && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="bg-muted rounded-lg p-4">
                  {commentLoading ? (
                    <div className="flex items-center justify-center gap-2 py-4 text-muted-foreground text-sm">
                      <LoadingSpinner size="sm" />
                      Loading comments...
                    </div>
                  ) : commentError ? (
                    <div className="text-red-500 text-sm font-medium mb-2">{commentError}</div>
                  ) : comments.length > 0 ? (
                    <>
                      <div className="space-y-4 max-h-[min(70vh,28rem)] overflow-y-auto pr-1">
                        {comments.map((comment) => {
                          return (
                            <div key={comment.id} className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <div className="flex min-w-0 flex-1 items-start gap-2">
                                  <DiscussionAuthorAvatar
                                    displayName={safeRender(cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous')}
                                    authorUserId={comment.userId || comment.user_id || comment.user?.id}
                                    authorImageUrl={(comment as { authorImageUrl?: string | null }).authorImageUrl}
                                  />
                                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="font-semibold text-sm text-gray-700">
                                    {cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous'}
                                  </span>
                                  <span className="text-xs text-gray-500">
                                    {formatTimeAgo(comment.createdAt)}
                                  </span>
                                  </div>
                                </div>
                                {isSignedIn && comment.userId?.toString() === user?.id?.toString() && (
                                  <button
                                    onClick={() =>
                                      handleDeleteComment(
                                        comment.id,
                                        comment.source === 'discussion' ? 'discussion' : 'home'
                                      )
                                    }
                                    className={cn('shrink-0 rounded p-1 transition-colors', iconActionMuted)}
                                    aria-label="Delete comment"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                              <p className="text-gray-700 mb-3">{comment.content}</p>
                              
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1">
                                  <UserReplyVoteButtons
                                    replyId={comment.id}
                                    voteSource={comment.source === 'discussion' ? 'discussion' : 'home'}
                                    initialUpvotes={commentVotes[comment.id]?.upvotes || 0}
                                    initialDownvotes={commentVotes[comment.id]?.downvotes || 0}
                                    onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [comment.id]: newCounts }))}
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => {
                                      // Redirect to report page with query parameters
                                      const params = new URLSearchParams({
                                        questionId: comment.id,
                                        username: cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous',
                                        content: comment.content,
                                        type: 'comment',
                                        returnTo: pathname,
                                      });

                                      window.location.href = `/report?${params.toString()}`;
                                    }}
                                    className={cn('rounded p-1 transition-colors', iconActionMuted)}
                                    aria-label="Report comment"
                                  >
                                    <Flag size={12} />
                                  </button>
                                  {isSignedIn && (
                                    <button
                                      onClick={() => handleReply(comment.id)}
                                      className="text-blue-600 hover:text-blue-800 text-sm flex items-center"
                                    >
                                      <Reply className="w-3 h-3 mr-1" />
                                      Reply
                                    </button>
                                  )}
                                </div>
                              </div>
                              {/* Replies */}
                              {comment.replies && comment.replies.length > 0 && (
                                <div className="ml-4 mt-2 space-y-2">
                                  {comment.replies.map((reply: any) => (
                                    <NewsReplyComponent
                                      key={reply.id}
                                      reply={reply}
                                      replyingTo={replyingTo}
                                      setReplyingTo={setReplyingTo}
                                      replyContent={replyContent}
                                      setReplyContent={setReplyContent}
                                      handleSubmitReply={handleSubmitReply}
                                      isSubmittingReply={isSubmittingReply}
                                      handleCancelReply={handleCancelReply}
                                      commentVotes={commentVotes}
                                      setCommentVotes={setCommentVotes}
                                      isSignedIn={isSignedIn || false}
                                      user={user}
                                      handleDeleteComment={handleDeleteComment}
                                      reportReturnTo={pathname}
                                    />
                                  ))}
                                </div>
                              )}
                              {/* Reply form */}
                              {replyingTo === comment.id && (
                                <form onSubmit={handleSubmitReply} className={cn('mt-2', discussionReplyComposerClass)}>
                                  <textarea
                                    ref={(el) => {
                                      if (el && replyingTo === comment.id) {
                                        el.focus();
                                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                      }
                                    }}
                                    value={replyContent}
                                    onChange={(e) => setReplyContent(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (!isPlainEnter(e)) return;
                                      e.preventDefault();
                                      handleSubmitReply();
                                    }}
                                    placeholder="Write a reply..."
                                    className={discussionReplyTextareaClass}
                                    rows={3}
                                  />
                                  <div className={discussionReplyFormActionsClass}>
                                    <button type="button" onClick={handleCancelReply} className={discussionReplyCancelButtonClass}>
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isSubmittingReply || !replyContent.trim()}
                                      className={cn(submitButtonClassName, 'px-4 py-2 text-sm h-auto min-h-9 rounded-lg')}
                                    >
                                      {isSubmittingReply ? 'Posting...' : 'Post Reply'}
                                    </button>
                                  </div>
                                </form>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div className="text-muted-foreground text-sm">No comments yet.</div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </>
      )}
      </div>
      </motion.div>
      
      <DiscussionPrompt
        isOpen={showDiscussionPrompt}
        onClose={() => setShowDiscussionPrompt(false)}
        onJoinDiscussion={handleJoinDiscussion}
        onDontShowAgain={handleDontShowAgain}
        articleTitle={title}
      />
      
      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onClose={() => setConfirmationModal({ 
          isOpen: false, 
          type: null,
          id: null,
          commentId: null,
          deleteSource: null,
          title: '',
          message: ''
        })}
        onConfirm={confirmDeleteComment}
        title="Delete Comment"
        message="Are you sure you want to delete this comment? This action cannot be undone."
        confirmText="Delete Comment"
        cancelText="Cancel"
        variant="danger"
        loading={isDeleting}
      />

    </>
  )
}
