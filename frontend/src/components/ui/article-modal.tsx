"use client";

import { useState, useEffect } from 'react';
import { X, ExternalLink, MessageCircle, Clock, ThumbsUp, ThumbsDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTimeAgo } from '@/lib/utils';
import { useAuth, useUser } from '@clerk/nextjs';
import { useVote } from '@/hooks/use-vote';
import toast from 'react-hot-toast';

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  author?: string;
  user?: {
    username: string;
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
  commentVoting 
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
}) {
  return (
    <div className="p-2 bg-muted/50 rounded">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{reply.author || reply.user?.username || 'Anonymous'}</span>
          {reply.parent && (
            <span className="text-xs text-muted-foreground">
              replied to {reply.parent.author || reply.parent.user?.username || 'Unknown'}
            </span>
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
            <ThumbsUp className="w-3 h-3" />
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
            <ThumbsDown className="w-3 h-3" />
          </Button>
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
        <form onSubmit={handleSubmitReply} className="space-y-2 pl-4 border-l-2 border-border mt-2">
          <textarea
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmitReply(e);
              }
            }}
            placeholder="Write a reply..."
            className="w-full p-2 border border-input rounded-md bg-background text-foreground resize-none text-sm"
            rows={2}
          />
          <div className="flex gap-2">
            <Button
              type="submit"
              size="sm"
              disabled={isSubmittingReply || !replyContent.trim()}
            >
              {isSubmittingReply ? 'Posting...' : 'Post Reply'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={handleCancelReply}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      {/* Nested replies */}
      {reply.replies && reply.replies.length > 0 && (
        <div className="space-y-2 pl-4 border-l-2 border-border mt-2">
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
            />
          ))}
        </div>
      )}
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
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const { upvotes, downvotes, loading: voting, handleVote } = useVote({ 
    postId: article.id, 
    initialUpvotes: article.upvotes || 0, 
    initialDownvotes: article.downvotes || 0 
  });
  const [commentVoting, setCommentVoting] = useState(false);
  const [preferredUsername, setPreferredUsername] = useState<string | null>(null);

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
      // Update the comment in the local state
      setComments(prev => prev.map(comment => 
        comment.id === commentId 
          ? { ...comment, votes: data.votes }
          : comment
      ));
    } catch (error) {
      console.error('Error voting on comment:', error);
      toast.error('Failed to vote. Please try again.');
    } finally {
      setCommentVoting(false);
    }
  };

  useEffect(() => {
    fetchComments();
  }, [article.id]);

  // Fetch preferred username on component mount
  useEffect(() => {
    const fetchPreferredUsername = async () => {
      try {
        const response = await fetch('/api/users/preferred-username');
        if (response.ok) {
          const data = await response.json();
          setPreferredUsername(data.preferredUsername);
          console.log('ArticleModal - Fetched preferred username:', data.preferredUsername);
        }
      } catch (error) {
        console.error('Error fetching preferred username:', error);
      }
    };
    
    fetchPreferredUsername();
  }, []);

  const fetchComments = async () => {
    try {
      const response = await fetch(`/api/comments/post/${article.id}`);
      if (response.ok) {
        const data = await response.json();
        setComments(data || []);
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
      // Get user info from the token or use fallback
      let username = 'Anonymous'
      
      // ONLY use preferred username from settings - NO Clerk data fallback
      console.log('ArticleModal - Preferred username state:', preferredUsername);
      
      if (preferredUsername && preferredUsername.trim() !== '') {
        username = preferredUsername;
        console.log('ArticleModal - ✅ USING ONLY PREFERRED USERNAME FROM SETTINGS:', username);
      } else {
        // NO CLERK DATA FALLBACK - Only use Anonymous if no preferred username
        username = 'Anonymous';
        console.log('ArticleModal - ❌ NO PREFERRED USERNAME SET - Using Anonymous (NO CLERK DATA)');
        console.log('ArticleModal - To set a username, go to Settings and update your username');
      }
      
      const response = await fetch(`/api/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: newComment,
          postId: article.id,
          author: username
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
      // Get user info from the token or use fallback
      let username = 'Anonymous'
      
      // ONLY use preferred username from settings - NO Clerk data fallback
      console.log('ArticleModal - Reply - Preferred username state:', preferredUsername);
      
      if (preferredUsername && preferredUsername.trim() !== '') {
        username = preferredUsername;
        console.log('ArticleModal - Reply - ✅ USING ONLY PREFERRED USERNAME FROM SETTINGS:', username);
      } else {
        // NO CLERK DATA FALLBACK - Only use Anonymous if no preferred username
        username = 'Anonymous';
        console.log('ArticleModal - Reply - ❌ NO PREFERRED USERNAME SET - Using Anonymous (NO CLERK DATA)');
      }
      
      const response = await fetch(`/api/comments/reply/${replyingTo}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: replyContent,
          author: username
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
                <Badge variant="secondary">{article.source}</Badge>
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
                  <ThumbsUp className="w-4 h-4" />
                  {upvotes}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleVote(-1)}
                  disabled={voting}
                  className="flex items-center gap-1"
                >
                  <ThumbsDown className="w-4 h-4" />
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
                <form onSubmit={handleCommentSubmit} className="space-y-2">
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleCommentSubmit(e);
                      }
                    }}
                    placeholder="Write a comment..."
                    className="w-full p-3 border border-input rounded-md bg-background text-foreground resize-none"
                    rows={3}
                  />
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      disabled={submitting || !newComment.trim()}
                      size="sm"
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
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{comment.author || comment.user?.username || 'Anonymous'}</span>
                            <span className="text-sm text-muted-foreground">
                              {formatTimeAgo(comment.createdAt)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => commentVote(comment.id, 'upvote')}
                              disabled={commentVoting}
                              className="p-1"
                            >
                              <ThumbsUp className="w-3 h-3" />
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
                              <ThumbsDown className="w-3 h-3" />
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
                          <form onSubmit={handleSubmitReply} className="space-y-2 pl-4 border-l-2 border-border">
                            <textarea
                              value={replyContent}
                              onChange={(e) => setReplyContent(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  handleSubmitReply(e);
                                }
                              }}
                              placeholder="Write a reply..."
                              className="w-full p-2 border border-input rounded-md bg-background text-foreground resize-none text-sm"
                              rows={2}
                            />
                            <div className="flex gap-2">
                              <Button
                                type="submit"
                                size="sm"
                                disabled={isSubmittingReply || !replyContent.trim()}
                              >
                                {isSubmittingReply ? 'Posting...' : 'Post Reply'}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={handleCancelReply}
                              >
                                Cancel
                              </Button>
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
