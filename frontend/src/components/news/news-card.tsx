import { motion, AnimatePresence } from 'framer-motion'
import { formatTimeAgo } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useVote } from '@/hooks/use-vote'
import { useAuth, useUser, useClerk } from '@clerk/nextjs'
import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { Send, Pencil, Trash2, X, Check, Flag } from 'lucide-react'
import { useCommentVote } from '@/hooks/use-comment-vote'
import Link from 'next/link'
import { SignInPrompt } from '@/components/ui/signin-prompt'
import { DiscussionPrompt } from '@/components/ui/discussion-prompt'
import { ConfirmationModal } from '@/components/ui/confirmation-modal'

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
  handleReportComment,
  preferredUsername
}: {
  reply: any;
  replyingTo: string | null;
  setReplyingTo: (id: string | null) => void;
  replyContent: string;
  setReplyContent: (content: string) => void;
  handleSubmitReply: (e: React.FormEvent) => void;
  isSubmittingReply: boolean;
  handleCancelReply: () => void;
  commentVotes: Record<string, { upvotes: number; downvotes: number }>;
  setCommentVotes: (updater: (prev: Record<string, { upvotes: number; downvotes: number }>) => Record<string, { upvotes: number; downvotes: number }>) => void;
  isSignedIn: boolean;
  user: any;
  handleDeleteComment: (id: string) => void;
  handleReportComment: (commentId: string, username: string, content: string) => void;
  preferredUsername: string | null;
}) {
  return (
    <div className="bg-gray-50 rounded p-2 border-l-2 border-gray-300">
      <div className="flex items-center mb-1">
        <span className="font-semibold text-xs text-gray-600 mr-2">
          {reply.author || reply.user?.username || 'Anonymous'}
        </span>
        {reply.parent && (
          <span className="text-xs text-gray-500 mr-2">
            replied to {reply.parent.author || reply.parent.user?.username || 'Unknown'}
          </span>
        )}
        <span className="text-xs text-gray-500">
          {formatTimeAgo(reply.createdAt)}
        </span>
        {isSignedIn && reply.userId === user?.id && (
          <button
            onClick={() => handleDeleteComment(reply.id)}
            className="ml-auto p-1 hover:bg-gray-100 rounded transition-colors group"
            aria-label="Delete reply"
          >
            <Trash2 size={12} className="text-gray-400 group-hover:text-red-600 transition-colors" />
          </button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <div className="text-sm text-gray-700 flex-1">{reply.content}</div>
        <div className="flex items-center gap-2">
          <CommentVoteButtons
            commentId={reply.id}
            initialUpvotes={commentVotes[reply.id]?.upvotes || 0}
            initialDownvotes={commentVotes[reply.id]?.downvotes || 0}
            onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [reply.id]: newCounts }))}
          />
          <button
            onClick={() => handleReportComment(reply.id, reply.author || reply.user?.username || 'Anonymous', reply.content)}
            className="p-1 hover:bg-red-50 rounded transition-colors group"
            aria-label="Report reply"
          >
            <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
          </button>
        </div>
      </div>
      
      {/* Reply button for this reply */}
      <div className="flex items-center gap-2 mt-2">
        <button
          onClick={() => setReplyingTo(reply.id)}
          className="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 hover:bg-blue-50 rounded transition-colors"
        >
          Reply
        </button>
      </div>

      {/* Reply form for this reply */}
      {replyingTo === reply.id && (
        <div className="mt-2 p-2 bg-gray-50 rounded border">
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
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSubmitReply(e);
              }
            }}
            placeholder="Write a reply..."
            className="w-full p-2 border rounded text-sm resize-none bg-background text-foreground"
            rows={2}
          />
          <div className="flex justify-end gap-2 mt-2">
            <button
              onClick={handleCancelReply}
              className="text-sm text-gray-600 hover:text-gray-800 px-3 py-1"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmitReply}
              disabled={isSubmittingReply || !replyContent.trim()}
              className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmittingReply ? 'Posting...' : 'Reply'}
            </button>
          </div>
        </div>
      )}

      {/* Nested replies */}
      {reply.replies && reply.replies.length > 0 && (
        <div className="ml-4 mt-2 space-y-2">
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
              handleReportComment={handleReportComment}
              preferredUsername={preferredUsername}
            />
          ))}
        </div>
      )}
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
  onVoteUpdate,
}: NewsCardProps) {
  const { isSignedIn, getToken } = useAuth()
  const { user } = useUser()
  const { session } = useClerk()
  const { upvotes, downvotes, handleVote, loading } = useVote({
    initialUpvotes,
    initialDownvotes,
    postId: id || '',
  })

  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState<any[]>([])
  const [commentInput, setCommentInput] = useState('')
  const [newComment, setNewComment] = useState('')
  const [commentLoading, setCommentLoading] = useState(false)
  const [commentError, setCommentError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [flash, setFlash] = useState<null | 'up' | 'down'>(null)
  const [commentVotes, setCommentVotes] = useState<Record<string, { upvotes: number; downvotes: number }>>({})
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)
  const [signInAction, setSignInAction] = useState<'comment' | 'vote' | 'interact'>('interact')
  const [showDiscussionPrompt, setShowDiscussionPrompt] = useState(false)
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    commentId: string | null;
  }>({
    isOpen: false,
    commentId: null
  });
  const [isDeleting, setIsDeleting] = useState(false)
  const [dontShowDiscussionPrompt, setDontShowDiscussionPrompt] = useState(false)
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportData, setReportData] = useState<{
    commentId: string;
    username: string;
    content: string;
  } | null>(null)
  const [reportForm, setReportForm] = useState({
    email: '',
    message: ''
  })
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)
  const [preferredUsername, setPreferredUsername] = useState<string | null>(null)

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

  // Load user preference for discussion prompt
  useEffect(() => {
    const savedPreference = localStorage.getItem('dontShowDiscussionPrompt');
    setDontShowDiscussionPrompt(savedPreference === 'true');
  }, []);

  // Fetch preferred username on component mount
  useEffect(() => {
    const fetchPreferredUsername = async () => {
      try {
        const response = await fetch('/api/users/preferred-username');
        if (response.ok) {
          const data = await response.json();
          setPreferredUsername(data.preferredUsername);
          console.log('NewsCard - Fetched preferred username:', data.preferredUsername);
        }
      } catch (error) {
        console.error('Error fetching preferred username:', error);
      }
    };
    
    fetchPreferredUsername();
  }, []);

  const fetchComments = async () => {
    setCommentLoading(true)
    setCommentError('')
    try {
      console.log(`NewsCard - Fetching comments for article ID: ${id}`);
      const res = await fetch(`/api/comments/post/${id}`)
      if (!res.ok) throw new Error('Failed to fetch comments')
      const data = await res.json()
      console.log('Fetched comments data:', data);
      const comments = data.comments || data || []
      console.log('Processed comments:', comments);
      setComments(comments)
      // Fetch vote counts for each comment
      const votesObj: Record<string, { upvotes: number; downvotes: number }> = {}
      await Promise.all(
        comments.map(async (comment: any) => {
          // Get votes for the main comment
          console.log(`NewsCard - Fetching votes for comment ${comment.id}`)
          const resp = await fetch(`/api/comments/${comment.id}/votes`)
          if (resp.ok) {
            const v = await resp.json()
            console.log(`NewsCard - Vote data for comment ${comment.id}:`, v)
            console.log(`NewsCard - Vote data success:`, v.success)
            console.log(`NewsCard - Vote data data object:`, v.data)
            
            // Extract the actual vote counts from the nested data object
            const voteCounts = v.data || { upvotes: 0, downvotes: 0 }
            console.log(`NewsCard - Extracted vote counts:`, voteCounts)
            console.log(`NewsCard - Upvotes:`, voteCounts.upvotes)
            console.log(`NewsCard - Downvotes:`, voteCounts.downvotes)
            
            votesObj[comment.id] = voteCounts
          } else {
            console.log(`NewsCard - Failed to fetch votes for comment ${comment.id}`)
            votesObj[comment.id] = { upvotes: 0, downvotes: 0 }
          }
          
          // Get votes for replies
          if (comment.replies) {
            await Promise.all(
              comment.replies.map(async (reply: any) => {
                console.log(`NewsCard - Fetching votes for reply ${reply.id}`)
                const resp = await fetch(`/api/comments/${reply.id}/votes`)
                if (resp.ok) {
                  const v = await resp.json()
                  console.log(`NewsCard - Reply vote data for ${reply.id}:`, v)
                  
                  // Extract the actual vote counts from the nested data object (same as main comments)
                  const voteCounts = v.data || { upvotes: 0, downvotes: 0 }
                  console.log(`NewsCard - Extracted reply vote counts for ${reply.id}:`, voteCounts)
                  
                  votesObj[reply.id] = voteCounts
                } else {
                  console.log(`NewsCard - Failed to fetch votes for reply ${reply.id}`)
                  votesObj[reply.id] = { upvotes: 0, downvotes: 0 }
                }
              })
            )
          }
        })
      )
      setCommentVotes(votesObj)
      // Debug log for comments (only after fetch)
      if (data && data.length > 0) {
        // eslint-disable-next-line no-console
        console.log('Comments data:', data)
      }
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
    try {
      const token = await getToken()
      const res = await fetch(`/api/comments/post/${id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content: commentInput }),
      })
      if (!res.ok) throw new Error('Failed to post comment')
      setCommentInput('')
      fetchComments()
      toast.success('Comment posted!')
    } catch (err: any) {
      setCommentError(err.message || 'Failed to post comment')
    } finally {
      setSubmitting(false)
    }
  }

  const handleInlineCommentSubmit = async () => {
    if (!newComment.trim() || !isSignedIn) {
      if (!isSignedIn) {
        setSignInAction('comment')
        setShowSignInPrompt(true)
      }
      return
    }
    setCommentLoading(true)
    setCommentError('')
    try {
      const token = await getToken()
      
      // Get user info from the token or use fallback
      let username = 'Anonymous'
      
      // ONLY use preferred username from settings - NO Clerk data fallback
      console.log('NewsCard - Preferred username state:', preferredUsername);
      
      if (preferredUsername && preferredUsername.trim() !== '') {
        username = preferredUsername;
        console.log('NewsCard - ✅ USING ONLY PREFERRED USERNAME FROM SETTINGS:', username);
      } else {
        // NO CLERK DATA FALLBACK - Only use Anonymous if no preferred username
        username = 'Anonymous';
        console.log('NewsCard - ❌ NO PREFERRED USERNAME SET - Using Anonymous (NO CLERK DATA)');
        console.log('NewsCard - To set a username, go to Settings and update your username');
      }
      
      console.log('Final username:', username);
      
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
      console.log('Sending comment with author:', username);
      console.log('User object:', user);
      if (!res.ok) throw new Error('Failed to post comment')
      
      const responseData = await res.json();
      console.log('Comment creation response:', responseData);
      
      setNewComment('')
      await fetchComments()
      toast.success('Comment posted!')
      
      // Show discussion prompt after successful comment (if user hasn't opted out)
      // Check localStorage directly to ensure we have the most up-to-date preference
      const shouldNotShowPrompt = localStorage.getItem('dontShowDiscussionPrompt') === 'true';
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
    try {
      const token = await getToken()
      if (!token) return

      // First, try to create a discussion for this article
      const discussionResponse = await fetch(`/api/discussions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title,
          description: `Discussion about: ${title}`,
          type: 'article',
          articleId: id
        }),
      })

      let discussionId = null;

      if (discussionResponse.ok) {
        const discussionData = await discussionResponse.json();
        console.log('Discussion created successfully:', discussionData);
        discussionId = discussionData.id;
      } else if (discussionResponse.status === 409) {
        // Discussion already exists, find it
        console.log('Discussion already exists, finding existing discussion...');
        const existingDiscussionResponse = await fetch(`/api/discussions/user`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        
        if (existingDiscussionResponse.ok) {
          const userDiscussions = await existingDiscussionResponse.json();
          const existingDiscussion = userDiscussions.find((d: any) => d.articleId === id);
          if (existingDiscussion) {
            discussionId = existingDiscussion.id;
          }
        }
      }

      // If we have a discussion ID, join it
      if (discussionId) {
        try {
          await fetch(`/api/discussions/${discussionId}/join`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
          });
          console.log('Successfully joined discussion');
        } catch (joinError) {
          console.log('Failed to join discussion:', joinError);
        }
      }

      // Navigate to discussions page
      window.location.href = `/discussions?id=${id}&article=${encodeURIComponent(title)}`
    } catch (error) {
      console.error('Error handling discussion:', error)
      // Fallback: just navigate
      window.location.href = `/discussions?id=${id}&article=${encodeURIComponent(title)}`
    }
  }

  const handleDontShowAgain = () => {
    setDontShowDiscussionPrompt(true);
    localStorage.setItem('dontShowDiscussionPrompt', 'true');
    setShowDiscussionPrompt(false);
  }

  const handleReply = (commentId: string) => {
    setReplyingTo(commentId);
    setReplyContent('');
  }

  const handleCancelReply = () => {
    setReplyingTo(null);
    setReplyContent('');
  }

  const handleSubmitReply = async () => {
    if (!replyingTo || !replyContent.trim()) return;

    setIsSubmittingReply(true);
    try {
      const token = await session?.getToken();
      
      // Get user info from the token or use fallback
      let username = 'Anonymous'
      
      // ONLY use preferred username from settings - NO Clerk data fallback
      console.log('NewsCard - Reply - Preferred username state:', preferredUsername);
      
      if (preferredUsername && preferredUsername.trim() !== '') {
        username = preferredUsername;
        console.log('NewsCard - Reply - ✅ USING ONLY PREFERRED USERNAME FROM SETTINGS:', username);
      } else {
        // NO CLERK DATA FALLBACK - Only use Anonymous if no preferred username
        username = 'Anonymous';
        console.log('NewsCard - Reply - ❌ NO PREFERRED USERNAME SET - Using Anonymous (NO CLERK DATA)');
      }
      
      const res = await fetch(`/api/comments/reply/${replyingTo}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ 
          content: replyContent,
          author: username
        }),
      });
      console.log('Sending reply with author:', username);
      console.log('User object:', user);

      if (res.ok) {
        const newReply = await res.json();
        // Refresh comments to show the new reply
        await fetchComments();
        setReplyingTo(null);
        setReplyContent('');
        toast.success('Reply posted!');
      } else {
        throw new Error('Failed to post reply');
      }
    } catch (error) {
      console.error('Error posting reply:', error);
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

  const handleVoteClick = async (value: number) => {
    if (!isSignedIn) {
      setSignInAction('vote')
      setShowSignInPrompt(true)
      return
    }
    
    const newCounts = await handleVote(value)
    if (newCounts) {
      onVoteUpdate(id || '', newCounts)
      setFlash(value === 1 ? 'up' : 'down')
      setTimeout(() => setFlash(null), 350)
    }
  }

  const handleDeleteComment = (commentId: string) => {
    setConfirmationModal({
      isOpen: true,
      commentId: commentId
    });
  };

  const handleReportComment = (commentId: string, username: string, content: string) => {
    setReportData({ commentId, username, content });
    setShowReportModal(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportData || !reportForm.email || !reportForm.message) return;

    setIsSubmittingReport(true);
    try {
      const response = await fetch(`/api/report/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: reportForm.email,
          message: `Report for comment by ${reportData.username}:\n\nComment ID: ${reportData.commentId}\nComment Content: "${reportData.content}"\n\nReport Message: ${reportForm.message}`
        }),
      });

      if (response.ok) {
        toast.success('Report submitted successfully');
        setShowReportModal(false);
        setReportData(null);
        setReportForm({ email: '', message: '' });
      } else {
        toast.error('Failed to submit report');
      }
    } catch (error) {
      console.error('Error submitting report:', error);
      toast.error('Failed to submit report');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const confirmDeleteComment = async () => {
    if (!confirmationModal.commentId) return;
    
    setIsDeleting(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/comments/${confirmationModal.commentId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!res.ok) throw new Error('Failed to delete comment');
      
      setComments(comments.filter(c => c.id !== confirmationModal.commentId));
      toast.success('Comment deleted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete comment');
    } finally {
      setIsDeleting(false);
      setConfirmationModal({ isOpen: false, commentId: null });
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-lg shadow-lg p-6 space-y-4"
      >
      <div className="flex items-start justify-between">
        <div className="space-y-3 flex-1">
          <h3 className="text-2xl font-bold leading-tight">{title}</h3>
          <div className="flex items-center space-x-2">
            <div className="w-6 h-6 bg-muted rounded-full flex items-center justify-center text-xs font-bold">
              {source.charAt(0)}
            </div>
            <p className="text-sm text-muted-foreground">
              {source} • {publishedAt ? formatTimeAgo(publishedAt) : 'Unknown date'}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-center space-y-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleVoteClick(1)}
            disabled={loading}
            className="hover:bg-gray-100 dark:hover:bg-gray-150 transition-colors"
          >
            <div className="relative inline-block w-12 text-center font-mono" style={{ minWidth: '2.5em', height: '1em' }}>
            <AnimatePresence initial={false}>
              <motion.span
                key={upvotes}
                  initial={{ y: 20, opacity: 0, position: 'absolute', left: 0, right: 0 }}
                animate={{ 
                  y: 0, 
                  opacity: 1,
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    color: flash === 'up' ? '#22c55e' : '#000000', // green-500
                }}
                  exit={{ y: -20, opacity: 0, position: 'absolute', left: 0, right: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20, color: { duration: 0.3 } }}
                  style={{ width: '100%' }}
              >
                ↑ {upvotes}
              </motion.span>
            </AnimatePresence>
            </div>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleVoteClick(-1)}
            disabled={loading}
            className="hover:bg-gray-100 dark:hover:bg-gray-150 transition-colors"
          >
            <div className="relative inline-block w-12 text-center font-mono" style={{ minWidth: '2.5em', height: '1em' }}>
            <AnimatePresence initial={false}>
              <motion.span
                key={downvotes}
                  initial={{ y: 20, opacity: 0, position: 'absolute', left: 0, right: 0 }}
                animate={{ 
                  y: 0, 
                  opacity: 1,
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    color: flash === 'down' ? '#ef4444' : '#000000', // red-500
                }}
                  exit={{ y: -20, opacity: 0, position: 'absolute', left: 0, right: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20, color: { duration: 0.3 } }}
                  style={{ width: '100%' }}
              >
                ↓ {downvotes}
              </motion.span>
            </AnimatePresence>
            </div>
          </Button>
        </div>
      </div>
      <p className="text-muted-foreground">{content}</p>
      {/* Top Comment Preview (moved here) */}
      {topComment && (commentVotes[topComment.id]?.upvotes || 0) > 0 && (
        <div className="mb-2 p-3 bg-gray-50 border border-gray-200 rounded-lg">
          <div className="flex items-center mb-1">
            <span className="font-semibold text-xs text-gray-700 mr-2">
              {topComment.author || topComment.user?.username || 'Anonymous'}
            </span>
            {(() => {
              let aff = topComment.user?.politicalAffiliation;
              if (!aff) return null;
              aff = aff.trim().toLowerCase().replace(/_/g, ' ');
              if (aff === 'prefer not to say') return null;
              let badgeClass = 'ml-1 px-2 py-0.5 rounded text-xs font-medium flex items-center ';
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
            })()}
            <span className="ml-3 px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-semibold uppercase tracking-wide">Top Comment</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-sm text-gray-800 flex-1">{topComment.content}</div>
            <div className="flex items-center gap-2">
              <CommentVoteButtons commentId={topComment.id} initialUpvotes={commentVotes[topComment.id]?.upvotes || 0} initialDownvotes={commentVotes[topComment.id]?.downvotes || 0} onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [topComment.id]: newCounts }))} />
              <button
                onClick={() => handleReportComment(topComment.id, topComment.author || topComment.user?.username || 'Anonymous', topComment.content)}
                className="p-1 hover:bg-red-50 rounded transition-colors group"
                aria-label="Report comment"
              >
                <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
              </button>
            </div>
          </div>
        </div>
      )}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline inline-block"
      >
        Read more →
      </a>
      {/* Comments Section */}
      {id && (
        <>
          {/* Inline Comment Input */}
          <div className="mt-6 border-t pt-4">
            <div className="flex space-x-3">
            <div className="flex-1">
              <textarea
                placeholder="Share your thoughts on this article..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInlineCommentSubmit();
                  }
                }}
                className="w-full p-3 border border-input rounded-md resize-none focus:outline-none focus:ring-2 focus:ring-primary bg-background text-foreground"
                rows={2}
              />
            </div>
            <Button
              onClick={handleInlineCommentSubmit}
              disabled={commentLoading || !newComment.trim()}
              className="self-end bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md shadow-md"
            >
              {commentLoading ? 'Posting...' : (
                <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                </svg>
              )}
            </Button>
          </div>
        </div>

        <div className="mt-4">
          {/* Always show 3 most recent comments for engagement */}
          {comments.length > 0 && (
            <div className="bg-muted rounded-lg p-4 mb-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-3">Recent Comments</h4>
              <div className="space-y-3">
                {comments.slice(0, 3).map((comment) => {
                  return (
                    <div key={comment.id} className="bg-white rounded p-2 border border-gray-200 flex flex-col">
                      <div className="flex items-center mb-1">
                        <span className="font-semibold text-xs text-gray-700 mr-2">
                          {comment.author || comment.user?.username || 'Anonymous'}
                        </span>
                        {(() => {
                          let aff = comment.user?.politicalAffiliation;
                          if (!aff) return null;
                          aff = aff.trim().toLowerCase().replace(/_/g, ' ');
                          if (aff === 'prefer not to say') return null;
                          let badgeClass = 'ml-1 px-2 py-0.5 rounded text-xs font-medium flex items-center ';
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
                        })()}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-sm text-gray-800 flex-1">{comment.content}</div>
                        <div className="flex items-center gap-1">
                          <CommentVoteButtons
                            commentId={comment.id}
                            initialUpvotes={commentVotes[comment.id]?.upvotes || 0}
                            initialDownvotes={commentVotes[comment.id]?.downvotes || 0}
                            onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [comment.id]: newCounts }))}
                          />
                          <button
                            onClick={() => handleReportComment(comment.id, comment.author || comment.user?.username || 'Anonymous', comment.content)}
                            className="p-1 hover:bg-red-50 rounded transition-colors group"
                            aria-label="Report comment"
                          >
                            <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                          </button>
                          {isSignedIn && (
                            <button
                              onClick={() => handleReply(comment.id)}
                              className="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 hover:bg-blue-50 rounded transition-colors"
                            >
                              Reply
                            </button>
                          )}
                        </div>
                      </div>
                      {/* Top Reply Only */}
                      {comment.replies && comment.replies.length > 0 && (() => {
                        // Find the reply with the most upvotes
                        const topReply = comment.replies.reduce((top: any, current: any) => {
                          const topVotes = commentVotes[top.id]?.upvotes || 0;
                          const currentVotes = commentVotes[current.id]?.upvotes || 0;
                          return currentVotes > topVotes ? current : top;
                        });
                        
                        return (
                          <div className="ml-4 mt-2">
                            <div className="bg-gray-50 rounded p-2 border-l-2 border-gray-300">
                              <div className="flex items-center mb-1">
                                <span className="font-semibold text-xs text-gray-600 mr-2">
                                  {topReply.author || topReply.user?.username || 'Anonymous'}
                                </span>
                                {topReply.parent && (
                                  <span className="text-xs text-gray-500 mr-2">
                                    replied to {topReply.parent.author || topReply.parent.user?.username || 'Unknown'}
                                  </span>
                                )}
                                <span className="text-xs text-gray-500">
                                  {formatTimeAgo(topReply.createdAt)}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="text-sm text-gray-700 flex-1">{topReply.content}</div>
                                <div className="flex items-center gap-2">
                                  <CommentVoteButtons
                                    commentId={topReply.id}
                                    initialUpvotes={commentVotes[topReply.id]?.upvotes || 0}
                                    initialDownvotes={commentVotes[topReply.id]?.downvotes || 0}
                                    onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [topReply.id]: newCounts }))}
                                  />
                                  <button
                                    onClick={() => handleReportComment(topReply.id, topReply.user?.username || 'Anonymous', topReply.content)}
                                    className="p-1 hover:bg-red-50 rounded transition-colors group"
                                    aria-label="Report reply"
                                  >
                                    <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                      {/* Reply form */}
                      {replyingTo === comment.id && (
                        <div className="mt-2 p-2 bg-gray-50 rounded border">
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
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSubmitReply();
                              }
                            }}
                            placeholder="Write a reply..."
                            className="w-full p-2 border rounded text-sm resize-none bg-background text-foreground"
                            rows={2}
                          />
                          <div className="flex justify-end gap-2 mt-2">
                            <button
                              onClick={handleCancelReply}
                              className="text-sm text-gray-600 hover:text-gray-800 px-3 py-1"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={handleSubmitReply}
                              disabled={isSubmittingReply || !replyContent.trim()}
                              className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isSubmittingReply ? 'Posting...' : 'Reply'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {comments.length > 3 && (
                <div className="mt-3 text-center">
                  <Link href={`/discussions?postId=${id}&article=${encodeURIComponent(title)}&id=${id}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-xs"
                    >
                      View All Comments ({comments.length})
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2 mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowComments((v) => !v)}
            >
              {showComments ? 'Hide Comments' : `Show Comments (${comments.length})`}
            </Button>
            <Button
              onClick={handleJoinDiscussion}
              variant="outline"
              size="sm"
            >
              Join Discussion
            </Button>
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
                    <div className="text-muted-foreground text-sm">Loading comments...</div>
                  ) : commentError ? (
                    <div className="text-red-500 text-sm font-medium mb-2">{commentError}</div>
                  ) : comments.length > 0 ? (
                    <>
                      <div className="space-y-3">
                        {comments.slice(0, 5).map((comment) => {
                          console.log('Comment:', {
                            commentUserId: comment.userId,
                            currentUserId: user?.id,
                            isMatch: comment.userId === user?.id
                          });
                          
                          return (
                            <div key={comment.id} className="bg-white rounded p-2 border border-gray-200 flex flex-col">
                              <div className="flex items-center mb-1">
                                <span className="font-semibold text-xs text-gray-700 mr-2">
                                  {comment.author || comment.user?.username || 'Anonymous'}
                                </span>
                                {(() => {
                                  let aff = comment.user?.politicalAffiliation;
                                  if (!aff) return null;
                                  aff = aff.trim().toLowerCase().replace(/_/g, ' ');
                                  if (aff === 'prefer not to say') return null;
                                  let badgeClass = 'ml-1 px-2 py-0.5 rounded text-xs font-medium flex items-center ';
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
                                })()}
                                {isSignedIn && comment.userId?.toString() === user?.id?.toString() && (
                                  <div className="ml-auto flex items-center gap-1">
                                    <button
                                      onClick={() => handleDeleteComment(comment.id)}
                                      className="p-1 hover:bg-gray-100 rounded transition-colors group"
                                      aria-label="Delete comment"
                                    >
                                      <Trash2 size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                                    </button>
                                  </div>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="text-sm text-gray-800 flex-1">{comment.content}</div>
                                <div className="flex items-center gap-1">
                                  <CommentVoteButtons
                                    commentId={comment.id}
                                    initialUpvotes={commentVotes[comment.id]?.upvotes || 0}
                                    initialDownvotes={commentVotes[comment.id]?.downvotes || 0}
                                    onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [comment.id]: newCounts }))}
                                  />
                                  <button
                                    onClick={() => handleReportComment(comment.id, comment.author || comment.user?.username || 'Anonymous', comment.content)}
                                    className="p-1 hover:bg-red-50 rounded transition-colors group"
                                    aria-label="Report comment"
                                  >
                                    <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                                  </button>
                                  {isSignedIn && (
                                    <button
                                      onClick={() => handleReply(comment.id)}
                                      className="text-xs text-blue-600 hover:text-blue-800 px-2 py-1 hover:bg-blue-50 rounded transition-colors"
                                    >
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
                                      handleReportComment={handleReportComment}
                                      preferredUsername={preferredUsername}
                                    />
                                  ))}
                                </div>
                              )}
                              {/* Reply form */}
                              {replyingTo === comment.id && (
                                <div className="mt-2 p-2 bg-gray-50 rounded border">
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
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSubmitReply();
                                      }
                                    }}
                                    placeholder="Write a reply..."
                                    className="w-full p-2 border rounded text-sm resize-none bg-background text-foreground"
                                    rows={2}
                                  />
                                  <div className="flex justify-end gap-2 mt-2">
                                    <button
                                      onClick={handleCancelReply}
                                      className="text-sm text-gray-600 hover:text-gray-800 px-3 py-1"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      onClick={handleSubmitReply}
                                      disabled={isSubmittingReply || !replyContent.trim()}
                                      className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                      {isSubmittingReply ? 'Posting...' : 'Reply'}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {comments.length > 5 && (
                        <div className="mt-4 text-center">
                          <Link
                            href={`/discussions?postId=${id}`}
                            className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                          >
                            Read All Discussions ({comments.length} comments)
                          </Link>
                        </div>
                      )}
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
      </motion.div>
      
      <SignInPrompt 
        action={signInAction}
        isOpen={showSignInPrompt}
        onClose={() => setShowSignInPrompt(false)}
      />
      
      <DiscussionPrompt
        isOpen={showDiscussionPrompt}
        onClose={() => setShowDiscussionPrompt(false)}
        onJoinDiscussion={handleJoinDiscussion}
        onDontShowAgain={handleDontShowAgain}
        articleTitle={title}
      />
      
      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onClose={() => setConfirmationModal({ isOpen: false, commentId: null })}
        onConfirm={confirmDeleteComment}
        title="Delete Comment"
        message="Are you sure you want to delete this comment? This action cannot be undone."
        confirmText="Delete Comment"
        cancelText="Cancel"
        variant="danger"
        loading={isDeleting}
      />

      {/* Report Modal */}
      {showReportModal && reportData && (
            <div className="fixed bg-black bg-opacity-50 flex items-center justify-center z-50" style={{ top: -50, left: -10, right: -10, bottom: -10, width: 'calc(100vw + 20px)', height: 'calc(100vh + 60px)' }}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">Report Comment</h3>
            <p className="text-sm text-gray-600 mb-4">
              Reporting comment by <strong>{reportData.username}</strong>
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
                  placeholder="Please explain why you're reporting this comment..."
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
    </>
  )
}

function CommentVoteButtons({ commentId, initialUpvotes, initialDownvotes, onVoteUpdate }: { commentId: string, initialUpvotes: number, initialDownvotes: number, onVoteUpdate: (newCounts: { upvotes: number, downvotes: number }) => void }) {
  const { upvotes, downvotes, loading, handleVote } = useCommentVote(commentId, initialUpvotes, initialDownvotes)
  const { isSignedIn } = useAuth()
  const [flash, setFlash] = useState<null | 'up' | 'down'>(null)
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)
  
  const handleVoteClick = async (value: number) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true)
      return
    }
    
    console.log(`CommentVoteButtons - Voting ${value} on comment ${commentId}`)
    const newCounts = await handleVote(value)
    console.log('CommentVoteButtons - Received newCounts:', newCounts)
    if (newCounts) {
      console.log('CommentVoteButtons - Calling onVoteUpdate with:', newCounts)
      onVoteUpdate(newCounts)
      setFlash(value === 1 ? 'up' : 'down')
      setTimeout(() => setFlash(null), 350)
    } else {
      console.log('CommentVoteButtons - No newCounts received, vote failed')
    }
  }
  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick(1)}
          animate={{ color: flash === 'up' ? '#22c55e' : '#000' }}
          transition={{ color: { duration: 0.3 } }}
          className="font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none"
          style={{ background: 'none' }}
        >
          ↑ {upvotes}
        </motion.button>
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick(-1)}
          animate={{ color: flash === 'down' ? '#ef4444' : '#000' }}
          transition={{ color: { duration: 0.3 } }}
          className="font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none"
          style={{ background: 'none' }}
        >
          ↓ {downvotes}
        </motion.button>
      </div>
      
      <SignInPrompt 
        action="vote"
        isOpen={showSignInPrompt}
        onClose={() => setShowSignInPrompt(false)}
      />
    </>
  )
} 