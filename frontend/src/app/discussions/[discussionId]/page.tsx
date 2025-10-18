'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import { ArrowLeft, MessageCircle, ThumbsUp, ThumbsDown, Reply, Flag, Trash2 } from 'lucide-react';
import { PoliticalAffiliationBadge } from '@/components/ui/political-affiliation-badge';
import { formatTimeAgo } from '@/lib/utils';
import { UserReplyVoteButtons } from '@/components/ui/user-reply-vote-buttons';
import { DiscussionVoteButtons } from '@/components/ui/discussion-vote-buttons';
import { useUserPreferences } from '@/hooks/use-user-preferences';

// Helper function to get political affiliation for a comment (prioritizing current user's settings)
const getCommentPoliticalAffiliation = (comment: any, currentUser: any, getPreference: (key: string, defaultValue?: string) => string) => {
  // First check if this is the current user's comment - prioritize their current settings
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
  
  // Fallback to stored database values for other users' comments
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
  
  return null;
};

interface Comment {
  id: string;
  content: string;
  author: string;
  userId: string;
  createdAt: string;
  upvotes: number;
  downvotes: number;
  replies: Comment[];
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
  upvotes: number;
  downvotes: number;
  comment_count: number;
  type: string;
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
  const [error, setError] = useState('');
  const [replyContent, setReplyContent] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyTextboxes, setReplyTextboxes] = useState<{ [commentId: string]: string }>({});
  const [replyVotes, setReplyVotes] = useState<{ [replyId: string]: { upvotes: number; downvotes: number } }>({});
  const [discussionVotes, setDiscussionVotes] = useState<{ upvotes: number; downvotes: number }>({ upvotes: 0, downvotes: 0 });
  
  // Report functionality
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportData, setReportData] = useState<{
    commentId?: string;
    username?: string;
    content?: string;
    type?: 'comment' | 'reply';
  } | null>(null);
  const [reportForm, setReportForm] = useState<{ email: string; message: string }>({ email: '', message: '' });
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Load discussion details and replies
  useEffect(() => {
    if (discussionId) {
      loadDiscussion();
      loadReplies();
    }
  }, [discussionId]);

  const loadDiscussion = async () => {
    try {
      console.log('Loading discussion with ID:', discussionId);
      const response = await fetch(`/api/discussions/user/${discussionId}?t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        console.log('Discussion data:', data);
        console.log('Discussion formattedDate:', data.discussion?.formattedDate);
        console.log('Discussion author:', data.discussion?.author);
        if (data.discussion) {
          setDiscussion(data.discussion);
          setDiscussionVotes({ 
            upvotes: data.discussion.upvotes || 0, 
            downvotes: data.discussion.downvotes || 0 
          });
        } else {
          console.log('No discussion found in response');
          setError('Discussion not found');
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        console.error('Failed to fetch discussion:', response.status, errorData);
        setError(errorData.error || 'Failed to load discussion');
      }
    } catch (error) {
      console.error('Error loading discussion:', error);
      setError('Failed to load discussion');
    }
  };

  const loadReplies = async () => {
    try {
      const response = await fetch(`/api/discussions/user-replies?discussionId=${discussionId}`);
      if (response.ok) {
        const data = await response.json();
        if (data.replies) {
          // First, format all replies
          const allReplies = data.replies.map((reply: any) => ({
            id: reply.id,
            content: reply.content,
            author: reply.author,
            userId: reply.user_id || '',
            createdAt: reply.created_at,
            upvotes: reply.upvotes,
            downvotes: reply.downvotes,
            parent_reply_id: reply.parent_reply_id,
            replies: [],
            user: reply.user || { 
              username: reply.author,
              politicalAffiliation: reply.political_affiliation || 'Not Affiliated' 
            }
          }));

          // Build hierarchical structure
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
                  parent.replies.push(reply);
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
        }
      }
    } catch (error) {
      console.error('Error loading replies:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent, parentReplyId?: string) => {
    e.preventDefault();
    const content = parentReplyId ? replyTextboxes[parentReplyId] : replyContent;
    if (!content?.trim() || isSubmittingReply) return;

    setIsSubmittingReply(true);
    try {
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
          politicalAffiliation: getPreference('politicalAffiliation', 'Not Affiliated')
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
      console.error('Error submitting reply:', error);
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
    // Set the reply textbox content for this comment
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
    setReplyTextboxes(prev => ({ ...prev, [commentId]: '' }));
  };

  // Report functionality handlers
  const handleReportComment = (commentId: string, username: string, content: string) => {
    setReportData({
      commentId,
      username,
      content,
      type: 'comment'
    });
    setShowReportModal(true);
  };

  const handleReportReply = (replyId: string, username: string, content: string) => {
    setReportData({
      commentId: replyId,
      username,
      content,
      type: 'reply'
    });
    setShowReportModal(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportData || !reportForm.email || !reportForm.message) return;

    setIsSubmittingReport(true);
    try {
      // Create form data for Formspree
      const formData = new FormData();
      formData.append('email', reportForm.email);
      
      const reportMessage = `Report for ${reportData.type === 'comment' ? 'comment' : 'reply'} by ${reportData.username}:\n\n${reportData.type === 'comment' ? 'Comment' : 'Reply'} ID: ${reportData.commentId}\nContent: "${reportData.content}"\n\nReport Message: ${reportForm.message}`;
      
      formData.append('message', reportMessage);

      const response = await fetch('https://formspree.io/f/xrbypzqd', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        setShowReportModal(false);
        setReportData(null);
        setReportForm({ email: '', message: '' });
        // You could add a success message here
      } else {
        console.error('Failed to submit report');
      }
    } catch (error) {
      console.error('Error submitting report:', error);
    } finally {
      setIsSubmittingReport(false);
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
                {isSignedIn && (
                  <button
                    onClick={() => handleReportReply(nestedReply.id, nestedReply.user?.username || nestedReply.author || 'Anonymous', nestedReply.content)}
                    className="p-1 hover:bg-red-50 rounded transition-colors group"
                    aria-label="Report reply"
                  >
                    <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                  </button>
                )}
              </div>
            </div>
            <p className="text-gray-700 mb-3">{nestedReply.content}</p>
            
            {/* Vote buttons for nested reply */}
            <UserReplyVoteButtons
              replyId={nestedReply.id}
              initialUpvotes={nestedReply.upvotes || 0}
              initialDownvotes={nestedReply.downvotes || 0}
              onVoteUpdate={(newCounts) => setReplyVotes((prev) => ({ ...prev, [nestedReply.id]: newCounts }))}
            />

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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading discussion...</p>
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
            onClick={() => router.push('/discussions')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Back to Discussions
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => router.push('/discussions')}
            className="flex items-center text-blue-600 hover:text-blue-800 mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Discussions
          </button>
          
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{discussion.title}</h1>
          <div className="flex items-center text-sm text-gray-500 mb-4">
            <span>By {discussion.author}</span>
            <span className="mx-2">•</span>
            <span>{discussion.formattedDate || formatTimeAgo(new Date(discussion.createdAt))}</span>
            <span className="mx-2">•</span>
            <span>{discussion.comment_count} replies</span>
          </div>
        </div>

        {/* Discussion Content */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 mb-6">
          <p className="text-gray-700 leading-relaxed mb-4">{discussion.content}</p>
          
          {/* Vote buttons for the discussion post */}
          <div className="flex items-center justify-between">
            <DiscussionVoteButtons
              discussionId={discussion.id}
              initialUpvotes={discussionVotes.upvotes}
              initialDownvotes={discussionVotes.downvotes}
              onVoteUpdate={(newCounts) => setDiscussionVotes(newCounts)}
            />
          </div>
        </div>

        {/* Replies Section */}
        <div className="bg-white rounded-lg p-6 border border-gray-200">
          <div className="flex items-center mb-6">
            <MessageCircle className="w-5 h-5 mr-2 text-gray-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Replies ({comments.length})
            </h2>
          </div>

          {/* Reply Form */}
          {isSignedIn && (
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
                  placeholder={replyingTo ? "Write your reply..." : "Add a reply to this discussion..."}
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
                    {replyingTo && (
                      <button
                        type="button"
                        onClick={handleCancelReply}
                        className="px-4 py-2 text-gray-600 hover:text-gray-800"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Replies List */}
          {comments.length > 0 ? (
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
                        <span className="text-xs text-gray-500">
                          {formatTimeAgo(new Date(comment.createdAt))}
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
                        {isSignedIn && (
                          <button
                            onClick={() => handleReportComment(comment.id, comment.user?.username || comment.author || 'Anonymous', comment.content)}
                            className="p-1 hover:bg-red-50 rounded transition-colors group"
                            aria-label="Report comment"
                          >
                            <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-gray-700 mb-3">{comment.content}</p>
                    
                    {/* Vote buttons */}
                    <UserReplyVoteButtons
                      replyId={comment.id}
                      initialUpvotes={comment.upvotes || 0}
                      initialDownvotes={comment.downvotes || 0}
                      onVoteUpdate={(newCounts) => setReplyVotes((prev) => ({ ...prev, [comment.id]: newCounts }))}
                    />

                    {/* Nested Reply Textbox */}
                    {isSignedIn && replyTextboxes[comment.id] !== undefined && (
                      <div className="mt-4 p-3 bg-gray-50 rounded-lg border-l-4 border-blue-500">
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
                  </div>

                  {/* Render nested replies using recursive function */}
                  {renderNestedReplies(comment.replies, comment)}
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

      {/* Report Modal */}
      {showReportModal && reportData && (
        <div className="fixed bg-black bg-opacity-50 flex items-center justify-center z-50" style={{ top: -50, left: -10, right: -10, bottom: -10, width: 'calc(100vw + 20px)', height: 'calc(100vh + 60px)' }}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">Report {reportData.type === 'comment' ? 'Comment' : 'Reply'}</h3>
            <p className="text-sm text-gray-600 mb-4">
              Reporting {reportData.type === 'comment' ? 'comment' : 'reply'} by <strong>{reportData.username}</strong>
            </p>
            <p className="text-xs text-gray-500 mb-4 p-2 bg-gray-50 rounded">
              "{reportData.content}"
            </p>
            <form onSubmit={handleSubmitReport} className="space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                  Your Email
                </label>
                <input
                  type="email"
                  id="email"
                  required
                  value={reportForm.email}
                  onChange={(e) => setReportForm(prev => ({ ...prev, email: e.target.value }))}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="your@email.com"
                />
              </div>
              <div>
                <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
                  Report Reason
                </label>
                <textarea
                  id="message"
                  required
                  value={reportForm.message}
                  onChange={(e) => setReportForm(prev => ({ ...prev, message: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmitReport(e);
                    }
                  }}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Please explain why you're reporting this content..."
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowReportModal(false);
                    setReportData(null);
                    setReportForm({ email: '', message: '' });
                  }}
                  className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport || !reportForm.email || !reportForm.message}
                  className="flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:bg-gray-400 rounded-md transition-colors"
                >
                  {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
