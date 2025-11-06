'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { ArrowLeft, MessageCircle, Reply, Flag, Trash2, ExternalLink, ArrowRight } from 'lucide-react';
import { PoliticalAffiliationBadge } from '@/components/ui/political-affiliation-badge';
import { ReferralBadge } from '@/components/ui/referral-badge';
import { UserReplyVoteButtons } from '@/components/ui/user-reply-vote-buttons';
import { formatTimeAgo } from '@/lib/utils';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { SocialShareCompact } from '@/components/ui/social-share';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';

// Helper function to get political affiliation for a comment (prioritizing current user's settings)
const getCommentPoliticalAffiliation = (comment: any, currentUser: any, getPreference: (key: string, defaultValue?: string) => string) => {
  // First, check if author field contains political affiliation (format: "Username|PoliticalAffiliation")
  // This is the most reliable source as it's stored with the comment
  if (comment.author && comment.author.includes('|')) {
    const parts = comment.author.split('|');
    const politicalAffiliation = parts[1];
    if (politicalAffiliation && politicalAffiliation !== 'none' && politicalAffiliation !== 'Not Affiliated') {
      return politicalAffiliation;
    }
  }
  
  // Fallback to stored database values for other users' comments
  if (comment.user?.politicalAffiliation && comment.user.politicalAffiliation !== 'Not Affiliated') {
    return comment.user.politicalAffiliation;
  }
  
  // For current user's own comments, check their current settings (but only if stored values don't exist)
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
  author: string;
  userId: string;
  createdAt: string;
  replies: Comment[];
  upvotes?: number;
  downvotes?: number;
  user: {
    username: string;
    politicalAffiliation: string | null;
  };
}

interface Discussion {
  id: string;
  title: string;
  content: string;
  author: string;
  userId: string;
  createdAt: string;
  formattedDate?: string;
  comment_count: number;
  type: string;
  articleId?: string;
  article_id?: string;
}

export default function UserDiscussionPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isSignedIn } = useUser();
  const { getPreference } = useUserPreferences();
  const discussionId = params.discussionId as string;

  const [discussion, setDiscussion] = useState<Discussion | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ isOpen: boolean; replyId: string | null }>({ isOpen: false, replyId: null });
  const [isDeleting, setIsDeleting] = useState(false);
  const [replyTextboxes, setReplyTextboxes] = useState<{ [commentId: string]: string }>({});

  // Calculate total reply count including nested replies
  const getTotalReplyCount = (replies: Comment[]): number => {
    let count = 0;
    const countReplies = (replyList: Comment[]) => {
      replyList.forEach(reply => {
        count++;
        if (reply.replies && reply.replies.length > 0) {
          countReplies(reply.replies);
        }
      });
    };
    countReplies(replies);
    return count;
  };

  const totalReplyCount = getTotalReplyCount(comments);

  // Load discussion details first
  useEffect(() => {
    if (discussionId) {
      loadDiscussion();
    }
  }, [discussionId]);

  // Load replies after discussion is loaded
  useEffect(() => {
    if (discussionId && discussion) {
      setLoadingReplies(true);
      loadReplies();
    }
  }, [discussionId, discussion]);

  const loadDiscussion = async (retryCount = 0) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/discussions/user/${discussionId}?t=${Date.now()}`);
      
      if (response.ok) {
        const data = await response.json();
        if (data.discussion) {
          console.log('Loaded discussion:', {
            id: data.discussion.id,
            articleId: data.discussion.articleId,
            article_id: data.discussion.article_id,
            title: data.discussion.title
          });
          setDiscussion(data.discussion);
          
          // NO VOTE FUNCTIONALITY ON THIS PAGE - completely removed to prevent interference
          
          setError('');
          setRetrying(false);
          setLoading(false);
        } else {
          setError('Discussion not found');
          setLoading(false);
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        
        // If it's a 404 and we haven't retried too many times, retry with exponential backoff
        if (response.status === 404 && retryCount < 3) {
          setRetrying(true);
          setTimeout(() => {
            loadDiscussion(retryCount + 1);
          }, (retryCount + 1) * 1000);
          return;
        }
        
        setError(errorData.error || 'Failed to load discussion');
        setLoading(false);
      }
    } catch (error) {
      
      // If it's a network error and we haven't retried too many times, retry
      if (retryCount < 3) {
        setRetrying(true);
        setTimeout(() => {
          loadDiscussion(retryCount + 1);
        }, (retryCount + 1) * 1000);
        return;
      }
      
      setError('Failed to load discussion');
      setLoading(false);
    }
  };

  const loadReplies = async () => {
    try {
      setLoadingReplies(true);
      const allReplies: any[] = [];
      
      // 1. Fetch replies from user_discussion_replies table (discussion-specific replies)
      const replyResponse = await fetch(`/api/discussions/user-replies?discussionId=${discussionId}`);
      if (replyResponse.ok) {
        const replyData = await replyResponse.json();
        if (replyData.replies && replyData.replies.length > 0) {
          // Format discussion replies
          const formattedReplies = replyData.replies.map((reply: any) => ({
            id: reply.id,
            content: reply.content,
            author: reply.author,
            userId: reply.userId || reply.user_id || (reply.user as any)?.id || '',
            user_id: reply.user_id || reply.userId || (reply.user as any)?.id || '', // Keep both for compatibility
            createdAt: reply.created_at,
            upvotes: reply.upvotes,
            downvotes: reply.downvotes,
            parent_reply_id: reply.parent_reply_id,
            replies: [],
            user: reply.user || { 
              username: reply.author,
              politicalAffiliation: reply.political_affiliation || 'Not Affiliated' 
            },
            source: 'discussion' // Mark as discussion reply
          }));
          allReplies.push(...formattedReplies);
        }
      }
      
      // 2. Fetch comments from comments table (home page comments) if discussion has articleId
      if (discussion?.articleId || discussion?.article_id) {
        const articleId = discussion.articleId || discussion.article_id;
        try {
          const commentResponse = await fetch(`/api/comments/post/${articleId}`);
          if (commentResponse.ok) {
            const commentData = await commentResponse.json();
            const comments = commentData.comments || commentData || [];
            
            if (Array.isArray(comments) && comments.length > 0) {
              // Format home page comments to match reply structure
              const formatComment = (comment: any): any => {
                const formatted = {
                  id: comment.id,
                  content: comment.content,
                  author: comment.author || comment.user?.username || 'Anonymous',
                  userId: comment.userId || comment.user_id || '',
                  createdAt: comment.createdAt || comment.created_at || comment.timestamp,
                  upvotes: comment.upvotes || 0,
                  downvotes: comment.downvotes || 0,
                  parent_reply_id: null, // Home page comments are top-level
                  replies: [],
                  user: comment.user || { 
                    username: comment.author || 'Anonymous',
                    politicalAffiliation: comment.user?.politicalAffiliation || 'Not Affiliated'
                  },
                  source: 'home' // Mark as home page comment
                };
                
                // Recursively format nested replies
                if (comment.replies && Array.isArray(comment.replies) && comment.replies.length > 0) {
                  formatted.replies = comment.replies.map((reply: any) => formatComment(reply));
                  formatted.replies.forEach((r: any) => {
                    r.parent_reply_id = formatted.id; // Set parent reference
                    r.source = 'home';
                  });
                }
                
                return formatted;
              };
              
              const formattedComments = comments.map(formatComment);
              allReplies.push(...formattedComments);
            }
          }
        } catch (error) {
          // Continue even if home page comments fail
        }
      }

      // 3. Build hierarchical structure from merged replies
      if (allReplies.length > 0) {
          const buildReplyTree = (replies: any[]): any[] => {
            const replyMap = new Map();
            const rootReplies: any[] = [];

            // First pass: create map of all replies
            replies.forEach(reply => {
              replyMap.set(reply.id, reply);
            });

            // Second pass: build the tree (handle multiple levels of nesting)
            replies.forEach(reply => {
              if (reply.parent_reply_id) {
                // This is a nested reply - find its parent
                const parent = replyMap.get(reply.parent_reply_id);
                if (parent) {
                if (!parent.replies) {
                  parent.replies = [];
                }
                parent.replies.push(reply);
              } else {
                // Parent not found, treat as root level
                rootReplies.push(reply);
              }
            } else {
                // This is a top-level reply
                rootReplies.push(reply);
              }
            });

            return rootReplies;
          };

          const hierarchicalReplies = buildReplyTree(allReplies);
          setComments(hierarchicalReplies);
      } else {
        setComments([]);
      }
    } catch (error) {
    } finally {
      setLoadingReplies(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent, parentReplyId?: string) => {
    e.preventDefault();
    const content = parentReplyId ? replyTextboxes[parentReplyId] : replyContent;
    if (!content?.trim() || isSubmittingReply) return;

    setIsSubmittingReply(true);
    try {
      // Generate a consistent user ID
      let userId = null;
      if (isSignedIn && user?.id) {
        userId = user.id;
      } else if (typeof window !== 'undefined') {
        // For anonymous users, generate a consistent ID
        let anonymousId = localStorage.getItem('anonymousId') || '';
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          localStorage.setItem('anonymousId', anonymousId);
        }
        userId = anonymousId;
      }

      const response = await fetch('/api/discussions/user-replies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content: content,
          discussionId: discussionId,
          parentReplyId: parentReplyId || replyingTo,
          username: user?.username || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'Anonymous',
          politicalAffiliation: getPreference('politicalAffiliation', 'Not Affiliated'),
          userId: userId
        }),
      });

      if (response.ok) {
        // Clear the appropriate reply content and hide the textbox
        if (parentReplyId) {
          setReplyTextboxes(prev => {
            const newState = { ...prev };
            delete newState[parentReplyId]; // Remove the textbox entirely
            return newState;
          });
        } else {
          setReplyContent('');
          setReplyingTo(null);
        }
        // Reload replies to show the new one
        loadReplies();
      } else {
        setError('Failed to submit reply');
      }
    } catch (error) {
      setError('Failed to submit reply');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleCancelReply = () => {
    setReplyingTo(null);
    setReplyContent('');
  };

  const handleReplyClick = (commentId: string) => {
    // Clear main reply form when replying to a comment
    setReplyContent('');
    setReplyingTo(null);
    // Set the reply textbox content for this comment (this will show the nested reply form)
    setReplyTextboxes(prev => ({ ...prev, [commentId]: '' }));
    
    // Scroll to the textbox after a short delay to ensure it's rendered
    setTimeout(() => {
      const textboxId = `reply-textbox-${commentId}`;
      const textbox = document.getElementById(textboxId);
      if (textbox) {
        textbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        textbox.focus();
      }
    }, 100);
  };

  const handleCancelNestedReply = (commentId: string) => {
    // Remove this comment's reply textbox
    setReplyTextboxes(prev => {
      const newState = { ...prev };
      delete newState[commentId];
      return newState;
    });
  };

  const handleDeleteReply = (replyId: string) => {
    if (!isSignedIn) {
      setError('Please sign in to delete replies');
      return;
    }
    setDeleteConfirmation({ isOpen: true, replyId });
  };

  const confirmDeleteReply = async () => {
    if (!deleteConfirmation.replyId) return;
    
    setIsDeleting(true);
    try {
      const response = await fetch(`/api/discussions/user-replies?replyId=${deleteConfirmation.replyId}&userId=${user?.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        // Reload replies to show the updated list
        loadReplies();
        setDeleteConfirmation({ isOpen: false, replyId: null });
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to delete reply');
        setDeleteConfirmation({ isOpen: false, replyId: null });
      }
    } catch (err) {
      setError('Failed to delete reply');
      setDeleteConfirmation({ isOpen: false, replyId: null });
    } finally {
      setIsDeleting(false);
    }
  };

  // Recursive function to render nested replies
  const renderNestedReplies = (replies: any[], parentComment: any, depth: number = 1) => {
    if (!replies || replies.length === 0) return null;

    // Prevent infinite recursion by limiting depth
    if (depth > 10) {
      console.warn('Maximum nesting depth reached');
      return null;
    }

    const marginLeft = Math.min(depth * 6, 24); // Use fixed margin values

    return (
      <div className={`mt-4 space-y-3`} style={{ marginLeft: `${marginLeft}px` }}>
        {replies.map((nestedReply: any) => (
          <div key={nestedReply.id} className="border-l-2 border-gray-300 pl-4 py-2">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center">
                <span className="font-semibold text-sm text-gray-700 mr-2">
                  {nestedReply.user?.username || nestedReply.author || 'Anonymous'}
                </span>
                <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(nestedReply, user, getPreference)} />
                <span className="text-xs text-gray-500 mr-2 ml-1">
                  replied to {parentComment.user?.username || parentComment.author || 'Anonymous'}
                </span>
                <span className="text-xs text-gray-500">
                  {formatTimeAgo(new Date(nestedReply.createdAt))}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {isSignedIn && (
                  <button
                    onClick={() => handleReplyClick(nestedReply.id)}
                    className="text-blue-600 hover:text-blue-800 text-sm flex items-center"
                  >
                    <Reply className="w-3 h-3 mr-1" />
                    Reply
                  </button>
                )}
                {/* Delete button - only show for the author */}
                {(() => {
                  // Get current user ID for comparison
                  let currentUserId = null;
                  if (isSignedIn && user?.id) {
                    currentUserId = user.id;
                  } else if (typeof window !== 'undefined') {
                    currentUserId = localStorage.getItem('anonymousId') || '';
                  }
                  
                  // Check all possible ID fields (handle different data structures)
                  const replyUserId = nestedReply.userId || (nestedReply as any).user_id || (nestedReply.user as any)?.id || '';
                  
                  // Convert to strings for comparison to handle different types
                  const canDelete = currentUserId && replyUserId && String(replyUserId) === String(currentUserId);
                  
                  return canDelete ? (
                    <button
                      onClick={() => handleDeleteReply(nestedReply.id)}
                      className="p-1 hover:bg-red-50 rounded transition-colors group"
                      aria-label="Delete reply"
                    >
                      <Trash2 size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                    </button>
                  ) : null;
                })()}
                {isSignedIn && (
                  <button
                    onClick={() => {
                      // Redirect to report page with query parameters
                      const params = new URLSearchParams({
                        questionId: nestedReply.id,
                        username: nestedReply.user?.username || nestedReply.author || 'Anonymous',
                        content: nestedReply.content,
                        type: 'reply'
                      });
                      
                      window.location.href = `/report?${params.toString()}`;
                    }}
                    className="p-1 hover:bg-red-50 rounded transition-colors group"
                    aria-label="Report reply"
                  >
                    <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                  </button>
                )}
              </div>
            </div>
            <div className="text-gray-700 mb-3 whitespace-pre-wrap">{nestedReply.content}</div>
            
            {/* Vote buttons for replies */}
            <div className="flex items-center gap-2 mt-2">
              <UserReplyVoteButtons
                replyId={nestedReply.id}
                initialUpvotes={nestedReply.upvotes || 0}
                initialDownvotes={nestedReply.downvotes || 0}
                onVoteUpdate={(newCounts) => {
                  // Update the reply in local state
                  setComments(prev => {
                    const updateReply = (replies: Comment[]): Comment[] => {
                      return replies.map(reply => {
                        if (reply.id === nestedReply.id) {
                          return { ...reply, upvotes: newCounts.upvotes, downvotes: newCounts.downvotes };
                        }
                        if (reply.replies && reply.replies.length > 0) {
                          return { ...reply, replies: updateReply(reply.replies) };
                        }
                        return reply;
                      });
                    };
                    return updateReply(prev);
                  });
                }}
              />
            </div>

            {/* Nested Reply Textbox for nested replies */}
            {isSignedIn && replyTextboxes[nestedReply.id] !== undefined && (
              <div className="mt-4 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-600">
                <form onSubmit={(e) => handleSubmitReply(e, nestedReply.id)}>
                  <textarea
                    id={`reply-textbox-${nestedReply.id}`}
                    value={replyTextboxes[nestedReply.id] || ''}
                    onChange={(e) => setReplyTextboxes(prev => ({ ...prev, [nestedReply.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmitReply(e, nestedReply.id);
                      }
                    }}
                    placeholder={`Reply to ${nestedReply.user?.username || nestedReply.author || 'Anonymous'}...`}
                    className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    rows={3}
                    required
                  />
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center space-x-3">
                      <button
                        type="submit"
                        disabled={isSubmittingReply || !replyTextboxes[nestedReply.id]?.trim()}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isSubmittingReply ? 'Posting...' : 'Reply'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelNestedReply(nestedReply.id)}
                        className="px-4 py-2 text-gray-600 hover:text-gray-800"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Recursively render deeper nested replies */}
            {renderNestedReplies(nestedReply.replies, nestedReply, depth + 1)}
          </div>
        ))}
      </div>
    );
  };

  if (loading || !discussion) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600 text-lg">
            {retrying ? 'Discussion is being created, please wait...' : 'Loading discussion...'}
          </p>
        </div>
      </div>
    );
  }

  if (error || !discussion) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error || 'Discussion not found'}</p>
          <button
            onClick={() => {
              // Use window.location for more reliable navigation
              window.location.href = '/discussions';
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Back to Discussions
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => {
              // Use window.location for more reliable navigation
              window.location.href = '/discussions';
            }}
            className="flex items-center text-blue-600 hover:text-blue-800 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Discussions
          </button>
          
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{discussion.title}</h1>
          <div className="flex items-center text-sm text-gray-500 mb-4">
            <span>By {discussion.author}</span>
            <span className="mx-2">•</span>
            <span>{discussion.formattedDate || formatTimeAgo((discussion as any).created_at ? new Date((discussion as any).created_at) : discussion.createdAt ? new Date(discussion.createdAt) : new Date())}</span>
            <span className="mx-2">•</span>
            <span>{totalReplyCount} replies</span>
          </div>
        </div>

        {/* Discussion Content */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 mb-6">
          <p className="text-gray-700 leading-relaxed mb-4">{discussion.content}</p>
          
          {/* Read Article and Share buttons */}
          <div className="flex items-center justify-between">
            {/* Read Article link - on the left */}
            {(discussion.articleId || discussion.article_id) && (
              <button
                onClick={() => {
                  const articleId = discussion.articleId || discussion.article_id;
                  const articleTitle = encodeURIComponent(discussion.title);
                  console.log('Navigating to article:', { articleId, articleTitle, fullUrl: `/discussions?id=${articleId}&article=${articleTitle}` });
                  // Use window.location for full page navigation to ensure it works
                  window.location.href = `/discussions?id=${articleId}&article=${articleTitle}`;
                }}
                className="flex items-center gap-1.5 text-blue-600 hover:text-blue-800 hover:underline text-sm font-medium transition-colors"
              >
                Read Article
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            
            {/* Share buttons - on the right */}
            <div className="flex items-center">
              <SocialShareCompact
                url={`/discussions/${discussion.id}`}
                title={discussion.title}
                description={discussion.content.substring(0, 100)}
              />
            </div>
          </div>
        </div>

        {/* Replies Section */}
        <div className="bg-white rounded-lg p-6 border border-gray-200">
          <div className="flex items-center mb-6">
            <MessageCircle className="w-5 h-5 mr-2 text-gray-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Replies ({totalReplyCount})
            </h2>
          </div>

          {/* Reply Form - Only show if NOT replying to a specific comment */}
          {isSignedIn && !replyingTo && Object.keys(replyTextboxes).length === 0 && (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <form onSubmit={handleSubmitReply}>
                <textarea
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmitReply(e);
                    }
                  }}
                  placeholder="Add a reply to this discussion..."
                  className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  rows={3}
                  required
                />
                <div className="flex items-center justify-between mt-3">
                  <div className="flex items-center space-x-3">
                    <button
                      type="submit"
                      disabled={isSubmittingReply || !replyContent.trim()}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmittingReply ? 'Posting...' : 'Reply'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Replies List */}
          {loadingReplies ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-10 w-10 border-3 border-blue-600 border-t-transparent mx-auto mb-4"></div>
              <p className="text-gray-600">Loading replies...</p>
            </div>
          ) : comments.length > 0 ? (
            <div className="space-y-4">
              {comments.map((comment) => (
                <div key={comment.id}>
                  {/* Render the comment */}
                  <div className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center">
                        <span className="font-semibold text-sm text-gray-700 mr-2">
                          {comment.user?.username || comment.author || 'Anonymous'}
                        </span>
                        <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(comment, user, getPreference)} />
                        <ReferralBadge referralCount={(comment.user as any)?.referralCount} />
                        <span className="text-xs text-gray-500">
                          {formatTimeAgo((comment as any).created_at ? new Date((comment as any).created_at) : comment.createdAt ? new Date(comment.createdAt) : new Date())}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {isSignedIn && (
                          <button
                            onClick={() => handleReplyClick(comment.id)}
                            className="text-blue-600 hover:text-blue-800 text-sm flex items-center"
                          >
                            <Reply className="w-3 h-3 mr-1" />
                            Reply
                          </button>
                        )}
                        {/* Delete button - only show for the author */}
                        {(() => {
                          // Get current user ID for comparison
                          let currentUserId = null;
                          if (isSignedIn && user?.id) {
                            currentUserId = user.id;
                          } else if (typeof window !== 'undefined') {
                            currentUserId = localStorage.getItem('anonymousId') || '';
                          }
                          
                          // Check all possible ID fields (handle different data structures)
                          // The API returns userId from user_id, so check both
                          const replyUserId = comment.userId || (comment as any).user_id || (comment.user as any)?.id || '';
                          
                          const canDelete = currentUserId && replyUserId && replyUserId !== '' && String(replyUserId) === String(currentUserId);
                          
                          return canDelete ? (
                            <button
                              onClick={() => handleDeleteReply(comment.id)}
                              className="p-1 hover:bg-red-50 rounded transition-colors group"
                              aria-label="Delete reply"
                            >
                              <Trash2 size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                            </button>
                          ) : null;
                        })()}
                        {isSignedIn && (
                          <button
                            onClick={() => {
                              // Redirect to report page with query parameters
                              const params = new URLSearchParams({
                                questionId: comment.id,
                                username: comment.user?.username || comment.author || 'Anonymous',
                                content: comment.content,
                                type: 'reply'
                              });
                              
                              window.location.href = `/report?${params.toString()}`;
                            }}
                            className="p-1 hover:bg-red-50 rounded transition-colors group"
                            aria-label="Report reply"
                          >
                            <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="text-gray-700 mb-3 whitespace-pre-wrap">{comment.content}</div>
                    
                    {/* Vote buttons for replies */}
                    <div className="flex items-center gap-2 mt-2">
                      <UserReplyVoteButtons
                        replyId={comment.id}
                        initialUpvotes={comment.upvotes || 0}
                        initialDownvotes={comment.downvotes || 0}
                        onVoteUpdate={(newCounts) => {
                          // Update the comment in local state
                          setComments(prev => prev.map(c => 
                            c.id === comment.id 
                              ? { ...c, upvotes: newCounts.upvotes, downvotes: newCounts.downvotes }
                              : c
                          ));
                        }}
                      />
                    </div>

                    {/* Reply Textbox */}
                    {isSignedIn && replyTextboxes[comment.id] !== undefined && (
                      <div className="mt-4 p-3 bg-blue-50 rounded-lg border-l-4 border-blue-600">
                        <form onSubmit={(e) => handleSubmitReply(e, comment.id)}>
                          <textarea
                            id={`reply-textbox-${comment.id}`}
                            value={replyTextboxes[comment.id] || ''}
                            onChange={(e) => setReplyTextboxes(prev => ({ ...prev, [comment.id]: e.target.value }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSubmitReply(e, comment.id);
                              }
                            }}
                            placeholder={`Reply to ${comment.user?.username || comment.author || 'Anonymous'}...`}
                            className="w-full p-3 border border-gray-300 rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            rows={3}
                            required
                          />
                          <div className="flex items-center justify-between mt-3">
                            <div className="flex items-center space-x-3">
                              <button
                                type="submit"
                                disabled={isSubmittingReply || !replyTextboxes[comment.id]?.trim()}
                                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {isSubmittingReply ? 'Posting...' : 'Reply'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelNestedReply(comment.id)}
                                className="px-4 py-2 text-gray-600 hover:text-gray-800"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* Render nested replies */}
                    {renderNestedReplies(comment.replies, comment, 1)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <MessageCircle className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>No replies yet. Be the first to reply!</p>
            </div>
          )}
        </div>
      </div>

      <ConfirmationModal
        isOpen={deleteConfirmation.isOpen}
        onClose={() => setDeleteConfirmation({ isOpen: false, replyId: null })}
        onConfirm={confirmDeleteReply}
        title="Delete Reply"
        message="Are you sure you want to delete this reply? This action cannot be undone."
        confirmText="Delete Reply"
        cancelText="Cancel"
        variant="danger"
        loading={isDeleting}
      />
    </div>
    </>
  );
}

// ArticleVoteDisplay component removed - no voting on detail page