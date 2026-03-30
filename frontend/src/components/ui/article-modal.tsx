"use client";

import { useState, useEffect } from 'react';
import { X, ExternalLink, MessageCircle, Clock, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTimeAgo, safeRender, cn } from '@/lib/utils';
import { iconActionMuted } from '@/lib/icon-action-classes';
import { handleTextareaEnterSubmit } from '@/lib/keyboard-submit';
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { useVote } from '@/hooks/use-vote';
import toast from 'react-hot-toast';
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons';
import { RepliedToAttribution } from '@/components/discussion/replied-to-attribution';
import { DiscussionAuthorAvatar } from '@/components/discussion/discussion-author-avatar';
import {
  discussionReplyComposerClass,
  discussionMainReplyComposerClass,
  discussionReplyTextareaClass,
  discussionReplyFormActionsClass,
  discussionReplyCancelButtonClass,
  discussionReplyThreadRowClass,
} from '@/components/discussion/discussion-reply-ui';
import { submitButtonClassName } from '@/components/ui/button';

// Helper function to clean author name by removing political affiliation suffix
const cleanAuthorName = (author: string | undefined) => {
  if (!author) return 'Anonymous';
  // Remove anything after the first | (political affiliation)
  return author.split('|')[0];
};

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  author?: string;
  userId?: string;
  user?: {
    id?: string;
    username: string;
    politicalAffiliation?: string;
  };
  votes: Array<{
    value: number;
  }>;
  replies: Comment[];
  parent?: {
    id: string;
    author?: string;
    user?: {
      username: string;
    };
  };
}

// Recursive component for rendering nested replies
function ReplyComponent({ 
  reply, 
  replyingTo, 
  setReplyingTo, 
  replyContent, 
  setReplyContent, 
  handleSubmitReply, 
  isSubmittingReply, 
  handleCancelReply, 
  commentVote, 
  commentVoting,
  user,
  handleDeleteReply
}: {
  reply: Comment;
  replyingTo: string | null;
  setReplyingTo: (id: string | null) => void;
  replyContent: string;
  setReplyContent: (content: string) => void;
  handleSubmitReply: (e: React.FormEvent) => void;
  isSubmittingReply: boolean;
  handleCancelReply: () => void;
  commentVote: (id: string, type: 'upvote' | 'downvote') => void;
  commentVoting: boolean;
  user: any;
  handleDeleteReply: (replyId: string) => void;
}) {
  const displayName = cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous';
  const authorUserId =
    reply.userId || (reply as { user_id?: string }).user_id || reply.user?.id;

  return (
    <div className={discussionReplyThreadRowClass}>
      <div className="flex items-start gap-1.5">
        <DiscussionAuthorAvatar
          displayName={displayName}
          authorUserId={authorUserId}
          authorImageUrl={(reply as { authorImageUrl?: string | null }).authorImageUrl}
          size="sm"
        />
        <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between mb-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 pr-1 font-medium text-sm">
            {displayName}
          </span>
          {reply.parent && (
            <RepliedToAttribution
              className="ml-1"
              parentDisplayName={
                cleanAuthorName(reply.parent.author) || reply.parent.user?.username || 'Unknown'
              }
            />
          )}
          <span className="text-xs text-muted-foreground">
            {formatTimeAgo(reply.createdAt)}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => commentVote(reply.id, 'upvote')}
            disabled={commentVoting}
            className="p-1"
          >
            <VoteUpIcon className="w-2.5 h-2.5" />
          </Button>
          <span className="text-xs">
            {reply.votes.reduce((sum, vote) => sum + vote.value, 0)}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => commentVote(reply.id, 'downvote')}
            disabled={commentVoting}
            className="p-1"
          >
            <VoteDownIcon className="w-2.5 h-2.5" />
          </Button>
          {/* Delete button - only show for the author */}
          {(() => {
            // Get current user ID for comparison
            let currentUserId = null;
            if (user?.id) {
              currentUserId = user.id;
            } else if (typeof window !== 'undefined') {
              // For anonymous users, try to get from localStorage or generate one
              let anonymousId = localStorage.getItem('anonymousId') || '';
              if (!anonymousId) {
                anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
                localStorage.setItem('anonymousId', anonymousId);
              }
              currentUserId = anonymousId;
            }
            
            // Show delete button if user IDs match
            const canDelete = currentUserId && reply.userId === currentUserId;
            
            return canDelete ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => handleDeleteReply(reply.id)}
                className={cn('p-1', iconActionMuted)}
                title="Delete reply"
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            ) : null;
          })()}
        </div>
      </div>
      <p className="text-sm text-foreground">{reply.content}</p>
      
      {/* Reply button for this reply */}
      <div className="flex items-center gap-2 mt-2">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setReplyingTo(reply.id)}
          className="text-xs"
        >
          Reply
        </Button>
      </div>

      {/* Reply form for this reply */}
      {replyingTo === reply.id && (
        <div className={cn('mt-2', discussionReplyComposerClass)}>
          <form onSubmit={handleSubmitReply}>
            <textarea
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              onKeyDown={(e) => handleTextareaEnterSubmit(e)}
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
        </div>
      )}

      {/* Nested replies */}
      {reply.replies && reply.replies.length > 0 && (
        <div className="mt-3 space-y-4 border-l-2 border-gray-200 pl-3 dark:border-border">
          {reply.replies.map((nestedReply) => (
            <ReplyComponent
              key={nestedReply.id}
              reply={nestedReply}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              replyContent={replyContent}
              setReplyContent={setReplyContent}
              handleSubmitReply={handleSubmitReply}
              isSubmittingReply={isSubmittingReply}
              handleCancelReply={handleCancelReply}
              commentVote={commentVote}
              commentVoting={commentVoting}
              user={user}
              handleDeleteReply={handleDeleteReply}
            />
          ))}
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

interface ArticleModalProps {
  article: {
    id: string;
    title: string;
    content: string;
    source: string;
    url: string;
    publishedAt: string;
    commentCount: number;
    upvotes: number;
    downvotes: number;
  };
  onClose: () => void;
}

export function ArticleModal({ article, onClose }: ArticleModalProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const { isSignedIn, getToken } = useAuthSafe();
  const { user } = useUserSafe();
  const { getPreference } = useUserPreferences();
  const { upvotes, downvotes, loading: voting, handleVote } = useVote({ 
    postId: article.id, 
    initialUpvotes: article.upvotes || 0, 
    initialDownvotes: article.downvotes || 0 
  });
  const [commentVoting, setCommentVoting] = useState(false);

  // Get username from Clerk user data
  const getDisplayUsername = () => {
    if (user?.username) {
      return user.username;
    }
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user?.firstName) {
      return user.firstName;
    }
    if (user?.emailAddresses?.[0]?.emailAddress) {
      return user.emailAddresses[0].emailAddress.split('@')[0];
    }
    return 'Anonymous';
  };

  const commentVote = async (commentId: string, type: 'upvote' | 'downvote') => {
    if (!isSignedIn) {
      toast.error('Please sign in to vote');
      return;
    }
    setCommentVoting(true);
    try {
      const token = await getToken();
      const response = await fetch(`/api/comments/${commentId}/vote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ value: type === 'upvote' ? 1 : -1 }),
      });
      if (!response.ok) throw new Error('Failed to vote');
      const data = await response.json();
      // Update the comment in the local state with the correct vote counts
      setComments(prev => prev.map(comment => 
        comment.id === commentId 
          ? { 
              ...comment, 
              votes: [
                ...Array(data.upvotes).fill({ value: 1 }),
                ...Array(data.downvotes).fill({ value: -1 })
              ]
            }
          : comment
      ));
    } catch (error) {
      toast.error('Failed to vote. Please try again.');
    } finally {
      setCommentVoting(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [article.id]);


  // Helper function to transform comment format recursively
  const transformCommentFormat = (comment: any): any => ({
    ...comment,
    votes: [
      ...Array(comment.upvotes || 0).fill({ value: 1 }),
      ...Array(comment.downvotes || 0).fill({ value: -1 })
    ],
    replies: comment.replies ? comment.replies.map(transformCommentFormat) : []
  });

  const fetchComments = async () => {
    try {
      const response = await fetch(`/api/comments/post/${article.id}`);
      if (response.ok) {
        const data = await response.json();
        const comments = data.comments || data || [];
        
        // Transform comments to match expected format with votes array
        const transformedComments = comments.map(transformCommentFormat);
        
        setComments(transformedComments);
      }
    } catch (err) {
      setError('Failed to load comments');
    } finally {
      setLoading(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !isSignedIn) return;

    setSubmitting(true);
    try {
  // Get username from Clerk user data
  const getDisplayUsername = () => {
    if (user?.username) {
      return user.username;
    }
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user?.firstName) {
      return user.firstName;
    }
    if (user?.emailAddresses?.[0]?.emailAddress) {
      return user.emailAddresses[0].emailAddress.split('@')[0];
    }
    return 'Anonymous';
  };
      
  const username = getDisplayUsername();
  
    // Get user's political affiliation from Supabase preferences
    const politicalAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
  
  const response = await fetch(`/api/comments/post/${article.id}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content: newComment,
      author: username,
      politicalAffiliation: politicalAffiliation
    }),
  });

      if (response.ok) {
        setNewComment('');
        fetchComments();
      }
    } catch (err) {
      setError('Failed to post comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = (commentId: string) => {
    setReplyingTo(commentId);
    setReplyContent('');
  };

  const handleCancelReply = () => {
    setReplyingTo(null);
    setReplyContent('');
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyContent.trim() || !replyingTo || !isSignedIn) return;

    setIsSubmittingReply(true);
    try {
      const username = getDisplayUsername();
      
    // Get user's political affiliation from Supabase preferences
    const politicalAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
    
    // Generate a consistent user ID
    let userId = null;
    if (user?.id) {
      userId = user.id;
    } else if (typeof window !== 'undefined') {
      // For anonymous users, try to get from localStorage or generate one
      let anonymousId = localStorage.getItem('anonymousId') || '';
      if (!anonymousId) {
        anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        localStorage.setItem('anonymousId', anonymousId);
      }
      userId = anonymousId;
    }
      
      const response = await fetch(`/api/comments/reply/${replyingTo}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: replyContent,
          author: username,
          politicalAffiliation: politicalAffiliation,
          userId: userId
        }),
      });

      if (response.ok) {
        setReplyContent('');
        setReplyingTo(null);
        fetchComments();
      }
    } catch (err) {
      setError('Failed to post reply');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    if (!isSignedIn) {
      toast.error('Please sign in to delete replies');
      return;
    }

    if (!confirm('Are you sure you want to delete this reply?')) {
      return;
    }

    try {
      const response = await fetch(`/api/comments/${replyId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        toast.success('Reply deleted successfully');
        fetchComments(); // Refresh comments
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to delete reply');
      }
    } catch (err) {
      toast.error('Failed to delete reply');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        margin: 0,
        padding: 0,
      }}
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="bg-background border border-border rounded-lg shadow-lg w-full max-w-4xl mx-4 max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-xl font-semibold">Article Details</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="p-2"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Article Content */}
        <div className="overflow-y-auto max-h-[80vh]">
          <div className="p-6 space-y-4">
            {/* Article Header */}
            <div className="space-y-3">
              <h1 className="text-2xl font-bold leading-tight">{article.title}</h1>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <Badge variant="secondary">{safeRender(article.source)}</Badge>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  {formatTimeAgo(article.publishedAt)}
                </div>
                <div className="flex items-center gap-1">
                  <MessageCircle className="w-4 h-4" />
                  {article.commentCount} comments
                </div>
              </div>
            </div>

            {/* Article Content */}
            <div className="prose max-w-none">
              <p className="text-foreground leading-relaxed">{article.content}</p>
            </div>

            {/* Article Actions */}
            <div className="flex items-center gap-4 pt-4 border-t border-border">
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleVote(1)}
                  disabled={voting}
                  className="flex items-center gap-1"
                >
                  <VoteUpIcon className="w-3.5 h-3.5" />
                  {upvotes}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleVote(-1)}
                  disabled={voting}
                  className="flex items-center gap-1"
                >
                  <VoteDownIcon className="w-3.5 h-3.5" />
                  {downvotes}
                </Button>
              </div>
              <Button
                size="sm"
                onClick={() => window.open(article.url, '_blank')}
                className="flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                Read Full Article
              </Button>
            </div>

            {/* Comments Section */}
            <div className="space-y-4 pt-6">
              <h3 className="text-lg font-semibold">Comments ({article.commentCount})</h3>

              {/* Comment Form */}
              {isSignedIn ? (
                <form onSubmit={handleCommentSubmit} className={discussionMainReplyComposerClass}>
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => handleTextareaEnterSubmit(e)}
                    placeholder="Write a comment..."
                    className={discussionReplyTextareaClass}
                    rows={3}
                  />
                  <div className={discussionReplyFormActionsClass}>
                    <Button
                      type="submit"
                      variant="submit"
                      disabled={submitting || !newComment.trim()}
                      className={cn(submitButtonClassName, 'px-6 py-2 h-auto min-h-10 rounded-lg')}
                    >
                      {submitting ? 'Posting...' : 'Post Comment'}
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="p-4 border border-border rounded-md text-center text-muted-foreground">
                  Please sign in to comment
                </div>
              )}

              {/* Comments List */}
              {loading ? (
                <div className="text-center text-muted-foreground">Loading comments...</div>
              ) : error ? (
                <div className="text-center text-red-500">{error}</div>
              ) : comments.length === 0 ? (
                <div className="text-center text-muted-foreground">No comments yet</div>
              ) : (
                <div className="space-y-4">
                  {comments.map((comment) => (
                    <Card key={comment.id} className="p-4">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-start gap-2">
                            <DiscussionAuthorAvatar
                              displayName={cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous'}
                              authorUserId={
                                comment.userId || (comment as { user_id?: string }).user_id || comment.user?.id
                              }
                              authorImageUrl={(comment as { authorImageUrl?: string | null }).authorImageUrl}
                              size="sm"
                            />
                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium">{cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous'}</span>
                            <span className="text-sm text-muted-foreground">
                              {formatTimeAgo(comment.createdAt)}
                            </span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => commentVote(comment.id, 'upvote')}
                              disabled={commentVoting}
                              className="p-1"
                            >
                              <VoteUpIcon className="w-2.5 h-2.5" />
                            </Button>
                            <span className="text-sm">
                              {comment.votes.reduce((sum, vote) => sum + vote.value, 0)}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => commentVote(comment.id, 'downvote')}
                              disabled={commentVoting}
                              className="p-1"
                            >
                              <VoteDownIcon className="w-2.5 h-2.5" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-foreground">{comment.content}</p>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleReply(comment.id)}
                            className="text-xs"
                          >
                            Reply
                          </Button>
                        </div>

                        {/* Reply Form */}
                        {replyingTo === comment.id && (
                          <form onSubmit={handleSubmitReply} className={cn('mt-2', discussionReplyComposerClass)}>
                            <textarea
                              value={replyContent}
                              onChange={(e) => setReplyContent(e.target.value)}
                              onKeyDown={(e) => handleTextareaEnterSubmit(e)}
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

                        {/* Replies */}
                        {comment.replies && comment.replies.length > 0 && (
                          <div className="space-y-2 pl-4 border-l-2 border-border">
                            {comment.replies.map((reply) => (
                              <ReplyComponent
                                key={reply.id}
                                reply={reply}
                                replyingTo={replyingTo}
                                setReplyingTo={setReplyingTo}
                                replyContent={replyContent}
                                setReplyContent={setReplyContent}
                                handleSubmitReply={handleSubmitReply}
                                isSubmittingReply={isSubmittingReply}
                                handleCancelReply={handleCancelReply}
                                commentVote={commentVote}
                                commentVoting={commentVoting}
                                user={user}
                                handleDeleteReply={handleDeleteReply}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
