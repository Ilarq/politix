"use client";

import { useState, useEffect } from 'react';
import { X, ExternalLink, MessageCircle, Clock, ThumbsUp, ThumbsDown, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTimeAgo, safeRender } from '@/lib/utils';
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { useVote } from '@/hooks/use-vote';
import toast from 'react-hot-toast';

// Helper function to clean author name by removing political affiliation suffix
const cleanAuthorName = (author: string | undefined) => {
  if (!author) return 'Anonymous';
  // Remove anything after the first | (political affiliation)
  return author.split('|')[0];
};

// Helper function to render political affiliation badge (matching comment style)
const renderPoliticalAffiliation = (affiliation: string | null | undefined) => {
  if (!affiliation) return null;
  let aff = affiliation.trim().toLowerCase().replace(/_/g, ' ');
  if (aff === 'prefer not to say') return null;
  
  let badgeClass = 'ml-1 px-2 py-0.5 rounded text-xs font-medium inline-flex items-center ';
  if (aff === 'republican') badgeClass += 'bg-red-100 text-red-600';
  else if (aff === 'democrat') badgeClass += 'bg-blue-100 text-blue-600';
  else if (aff === 'libertarian') badgeClass += 'bg-yellow-100 text-yellow-700';
  else if (aff === 'green' || aff === 'green party') badgeClass += 'bg-green-100 text-green-700';
  else if (aff === 'independent') badgeClass += 'bg-gray-200 text-gray-600';
  else if (aff === 'not affiliated') badgeClass += 'bg-gray-100 text-gray-400';
  else badgeClass += 'bg-gray-100 text-gray-600';
  
  const affDisplay = aff.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return (
    <span className={badgeClass}>
      • {affDisplay}
    </span>
  );
};

// Helper function to get political affiliation for a comment (with Supabase fallback for current user)
const getCommentPoliticalAffiliation = (comment: any, currentUser: any, getPreference: (key: string, defaultValue?: string) => string) => {
  // If comment already has political affiliation, use it
  if (comment.user?.politicalAffiliation) {
    return comment.user.politicalAffiliation;
  }
  
  // Check if author field contains political affiliation (format: "Username|PoliticalAffiliation")
  if (comment.author && comment.author.includes('|')) {
    const parts = comment.author.split('|');
    const politicalAffiliation = parts[1];
    if (politicalAffiliation && politicalAffiliation !== 'none') {
      return politicalAffiliation;
    }
  }
  
  // If this is the current user's comment, check Supabase preferences
  if (currentUser && comment.author) {
    const currentUsername = currentUser.username || 
                           (currentUser.firstName && currentUser.lastName ? `${currentUser.firstName} ${currentUser.lastName}` : '') ||
                           currentUser.firstName ||
                           (currentUser.emailAddresses?.[0]?.emailAddress ? currentUser.emailAddresses[0].emailAddress.split('@')[0] : '');
    
    // Check if the author matches (either exact match or starts with currentUsername|)
    if (comment.author === currentUsername || comment.author.startsWith(`${currentUsername}|`)) {
      const savedAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
      if (savedAffiliation && savedAffiliation !== 'Not Affiliated') {
        return savedAffiliation;
      }
    }
  }
  
  return null;
};

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  author?: string;
  userId?: string;
  user?: {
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
  getPreference,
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
  getPreference: (key: string, defaultValue?: string) => string;
  handleDeleteReply: (replyId: string) => void;
}) {
  return (
    <div className="p-2 bg-muted/50 rounded">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm">{cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous'}</span>
          {renderPoliticalAffiliation(getCommentPoliticalAffiliation(reply, user, getPreference))}
          {reply.parent && (
            <span className="text-xs text-muted-foreground">
              replied to {cleanAuthorName(reply.parent.author) || reply.parent.user?.username || 'Unknown'}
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
                className="p-1 hover:bg-red-50 hover:text-red-600"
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
              user={user}
              getPreference={getPreference}
              handleDeleteReply={handleDeleteReply}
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
      console.error('Error voting on comment:', error);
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
      console.error('Error deleting reply:', err);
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
                            <span className="font-medium">{cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous'}</span>
                            {renderPoliticalAffiliation(getCommentPoliticalAffiliation(comment, user, getPreference))}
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
                                user={user}
                                getPreference={getPreference}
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
