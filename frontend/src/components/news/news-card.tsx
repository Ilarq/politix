import { motion, AnimatePresence } from 'framer-motion'
import { formatTimeAgo, safeRender } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useVote } from '@/hooks/use-vote'
import { useAuthSafe, useClerkSafe, useUserSafe } from '@/hooks/use-auth-safe'
import { useUserPreferences } from '@/hooks/use-user-preferences'
import toast from 'react-hot-toast'
import { useState, useEffect } from 'react'
import { Send, Pencil, Trash2, X, Check, Flag, Reply } from 'lucide-react'
import { useCommentVote } from '@/hooks/use-comment-vote'
import Link from 'next/link'
import { SignInPrompt } from '@/components/ui/signin-prompt'
import { DiscussionPrompt } from '@/components/ui/discussion-prompt'
import { ConfirmationModal } from '@/components/ui/confirmation-modal'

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
  console.log('getCommentPoliticalAffiliation called with:', {
    commentId: comment.id,
    commentAuthor: comment.author,
    commentUser: comment.user,
    currentUser: currentUser?.username || currentUser?.firstName
  });
  
  // If comment already has political affiliation, use it
  if (comment.user?.politicalAffiliation) {
    console.log('Found political affiliation in comment.user:', comment.user.politicalAffiliation);
    return comment.user.politicalAffiliation;
  }
  
  // Check if author field contains political affiliation (format: "Username|PoliticalAffiliation")
  if (comment.author && comment.author.includes('|')) {
    const parts = comment.author.split('|');
    const politicalAffiliation = parts[1];
    if (politicalAffiliation && politicalAffiliation !== 'none') {
      console.log('Found political affiliation in author field:', politicalAffiliation);
      return politicalAffiliation;
    }
  }
  
  // If this is the current user's comment, check Supabase preferences
  if (currentUser && comment.author) {
    const currentUsername = currentUser.username || 
                           (currentUser.firstName && currentUser.lastName ? `${currentUser.firstName} ${currentUser.lastName}` : '') ||
                           currentUser.firstName ||
                           (currentUser.emailAddresses?.[0]?.emailAddress ? currentUser.emailAddresses[0].emailAddress.split('@')[0] : '');
    
    console.log('Checking if comment author matches current user:', {
      commentAuthor: comment.author,
      currentUsername: currentUsername
    });
    
    // Check if the author matches (either exact match or starts with currentUsername|)
    if (comment.author === currentUsername || comment.author.startsWith(`${currentUsername}|`)) {
      const savedAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
      console.log('Found saved affiliation for current user:', savedAffiliation);
      if (savedAffiliation && savedAffiliation !== 'Not Affiliated') {
        return savedAffiliation;
      }
    }
  }
  
  console.log('No political affiliation found for comment:', comment.id);
  return null;
};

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
  getPreference,
  handleDeleteComment,
  handleReportComment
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
  getPreference: (key: string, defaultValue?: string) => string;
  handleDeleteComment: (id: string) => void;
  handleReportComment: (commentId: string, username: string, content: string) => void;
}) {
  return (
    <div className="p-3 border-l-2 border-gray-300">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center">
          <span className="font-semibold text-xs text-gray-600 mr-2">
            {safeRender(cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous')}
          </span>
          {renderPoliticalAffiliation(getCommentPoliticalAffiliation(reply, user, getPreference))}
          {reply.parent && (
            <span className="text-xs text-gray-500 mr-2 ml-1">
              replied to {safeRender(cleanAuthorName(reply.parent.author) || reply.parent.user?.username || 'Unknown')}
            </span>
          )}
        </div>
        <div className="flex items-center">
          <span className="text-xs text-gray-500 mr-2">
            {formatTimeAgo(reply.createdAt ? new Date(reply.createdAt) : new Date())}
          </span>
          {isSignedIn && reply.userId === user?.id && (
            <button
              onClick={() => handleDeleteComment(reply.id)}
              className="p-1 hover:bg-gray-100 rounded transition-colors group"
              aria-label="Delete reply"
            >
              <Trash2 size={12} className="text-gray-400 group-hover:text-red-600 transition-colors" />
            </button>
          )}
        </div>
      </div>
      <p className="text-gray-700 mb-3">{safeRender(reply.content)}</p>
      
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <CommentVoteButtons
            commentId={reply.id}
            initialUpvotes={commentVotes[reply.id]?.upvotes || 0}
            initialDownvotes={commentVotes[reply.id]?.downvotes || 0}
            onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [reply.id]: newCounts }))}
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleReportComment(reply.id, safeRender(cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous'), safeRender(reply.content))}
            className="p-1 hover:bg-red-50 rounded transition-colors group"
            aria-label="Report reply"
          >
            <Flag size={12} className="text-gray-400 group-hover:text-red-600 transition-colors" />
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
          {reply.replies.slice(0, 1).map((nestedReply: any) => (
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
              getPreference={getPreference}
              handleDeleteComment={handleDeleteComment}
              handleReportComment={handleReportComment}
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
  // UI State for comments and interactions
  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState<any[]>([])
  const [commentInput, setCommentInput] = useState('')
  const [commentLoading, setCommentLoading] = useState(false)
  const [commentError, setCommentError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [flash, setFlash] = useState('')
  const [commentVotes, setCommentVotes] = useState<Record<string, { upvotes: number; downvotes: number }>>({})
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)
  const [signInAction, setSignInAction] = useState<'comment' | 'vote' | 'interact'>('comment')
  const [showDiscussionPrompt, setShowDiscussionPrompt] = useState(false)
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    type: 'discussion' | 'comment' | 'user-question' | 'user-answer' | null;
    id: string | null;
    commentId?: string | null;
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: null,
    id: null,
    commentId: null,
    title: '',
    message: ''
  })
  const [isDeleting, setIsDeleting] = useState(false)
  const [dontShowDiscussionPrompt, setDontShowDiscussionPrompt] = useState(false)
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [isSubmittingReply, setIsSubmittingReply] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportData, setReportData] = useState<{
    commentId?: string;
    username?: string;
    content?: string;
    type?: 'comment' | 'vote' | 'interact';
  } | null>(null)
  const [reportForm, setReportForm] = useState<{ email: string; message: string }>({ email: '', message: '' })
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)
  const [newComment, setNewComment] = useState('')
  const { isSignedIn, getToken } = useAuthSafe()
  const { user } = useUserSafe()
  const { session } = useClerkSafe()
  const { preferences, setPreference, getPreference } = useUserPreferences()
  const { upvotes, downvotes, handleVote, loading } = useVote({
    initialUpvotes,
    initialDownvotes,
    postId: id || '',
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

  // Load user preference for discussion prompt
  useEffect(() => {
    const savedPreference = getPreference('dontShowDiscussionPrompt', 'false');
    setDontShowDiscussionPrompt(savedPreference === 'true');
  }, [getPreference]);


  const fetchComments = async () => {
    setCommentLoading(true)
    setCommentError('')
    try {
      const res = await fetch(`/api/comments/post/${id}`)
      if (!res.ok) throw new Error('Failed to fetch comments')
      const data = await res.json()
      const comments = data.comments || data || []
      setComments(comments)
      // Fetch vote counts for each comment using the unified comment-votes API
      const votesObj: Record<string, { upvotes: number; downvotes: number }> = {}
      await Promise.all(
        comments.map(async (comment: any) => {
          // Get votes for the main comment using unified API
          const resp = await fetch(`/api/comment-votes?commentId=${comment.id}`)
          if (resp.ok) {
            const v = await resp.json()
            votesObj[comment.id] = { upvotes: v.upvotes || 0, downvotes: v.downvotes || 0 }
          } else {
            votesObj[comment.id] = { upvotes: 0, downvotes: 0 }
          }
          
          // Get votes for replies
          if (comment.replies) {
            await Promise.all(
              comment.replies.map(async (reply: any) => {
                const resp = await fetch(`/api/comment-votes?commentId=${reply.id}`)
                if (resp.ok) {
                  const v = await resp.json()
                  votesObj[reply.id] = { upvotes: v.upvotes || 0, downvotes: v.downvotes || 0 }
                } else {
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
    try {
      const token = await getToken()
      if (!token) return

      // First, try to create a discussion for this article
      const discussionResponse = await fetch(`/api/discussions/user`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title,
          content: `Discussion about: ${title}`,
          type: 'user',  // Use 'user' type for article discussions
          articleId: id
        }),
      })

      let discussionId = null;

      if (discussionResponse.ok) {
        const discussionData = await discussionResponse.json();
        discussionId = discussionData.discussion?.id || discussionData.id;
      } else {
        console.error('Failed to create discussion:', discussionResponse.status, await discussionResponse.text());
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
    setPreference('dontShowDiscussionPrompt', 'true');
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
      console.error('Error posting reply:', error);
      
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

  const handleVoteClick = async (value: number) => {
    if (!isSignedIn) {
      setSignInAction('vote')
      setShowSignInPrompt(true)
      return
    }
    
    const response = await handleVote(value)
    console.log('handleVoteClick response:', response)
    if (response) {
      // Extract only the vote counts for the parent component
      const newCounts = { upvotes: response.upvotes, downvotes: response.downvotes }
      console.log('Calling onVoteUpdate with:', id, newCounts)
      onVoteUpdate(id || '', newCounts)
      setFlash(value === 1 ? 'up' : 'down')
      setTimeout(() => setFlash(''), 350)
    }
  }

  const handleDeleteComment = (commentId: string) => {
    setConfirmationModal({
      isOpen: true,
      type: 'comment',
      id: commentId,
      commentId: commentId,
      title: 'Delete Comment',
      message: 'Are you sure you want to delete this comment?'
    });
  };

  const handleReportComment = (commentId: string, username: string, content: string) => {
    setReportData({ commentId, username, content, type: 'comment' });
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
      
      const reportMessage = `Report for comment by ${reportData.username}:\n\nComment ID: ${reportData.commentId}\nComment Content: "${reportData.content}"\n\nReport Message: ${reportForm.message}`;
      
      formData.append('message', reportMessage);

      const response = await fetch('https://formspree.io/f/xrbypzqd', {
        method: 'POST',
        body: formData,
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
      setConfirmationModal({ 
        isOpen: false, 
        type: null,
        id: null,
        commentId: null,
        title: '',
        message: ''
      });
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
                    color: flash === 'up' ? '#22c55e' : '#000000',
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
                    color: flash === 'down' ? '#ef4444' : '#000000',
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
              {safeRender(topComment.author || topComment.user?.username || 'Anonymous')}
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
            <div className="text-sm text-gray-800 flex-1">{safeRender(topComment.content)}</div>
            <div className="flex items-center gap-2">
              <CommentVoteButtons commentId={topComment.id} initialUpvotes={commentVotes[topComment.id]?.upvotes || 0} initialDownvotes={commentVotes[topComment.id]?.downvotes || 0} onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [topComment.id]: newCounts }))} />
              <button
                onClick={() => handleReportComment(topComment.id, safeRender(topComment.author || topComment.user?.username || 'Anonymous'), safeRender(topComment.content))}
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
          {/* Recent Comments section temporarily removed */}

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
                      <div className="space-y-4">
                        {comments.slice(0, 1).map((comment) => {
                          return (
                            <div key={comment.id} className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center">
                                  <span className="font-semibold text-sm text-gray-700 mr-2">
                                    {cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous'}
                                  </span>
                                  {renderPoliticalAffiliation(getCommentPoliticalAffiliation(comment, user, getPreference))}
                                  <span className="text-xs text-gray-500 ml-2">
                                    {formatTimeAgo(comment.createdAt)}
                                  </span>
                                </div>
                                {isSignedIn && comment.userId?.toString() === user?.id?.toString() && (
                                  <button
                                    onClick={() => handleDeleteComment(comment.id)}
                                    className="p-1 hover:bg-gray-100 rounded transition-colors group"
                                    aria-label="Delete comment"
                                  >
                                    <Trash2 size={12} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                                  </button>
                                )}
                              </div>
                              <p className="text-gray-700 mb-3">{comment.content}</p>
                              
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1">
                                  <CommentVoteButtons
                                    commentId={comment.id}
                                    initialUpvotes={commentVotes[comment.id]?.upvotes || 0}
                                    initialDownvotes={commentVotes[comment.id]?.downvotes || 0}
                                    onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [comment.id]: newCounts }))}
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleReportComment(comment.id, cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous', comment.content)}
                                    className="p-1 hover:bg-red-50 rounded transition-colors group"
                                    aria-label="Report comment"
                                  >
                                    <Flag size={12} className="text-gray-400 group-hover:text-red-600 transition-colors" />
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
                                  {comment.replies.slice(0, 1).map((reply: any) => (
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
                                      getPreference={getPreference}
                                      handleDeleteComment={handleDeleteComment}
                                      handleReportComment={handleReportComment}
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
                      {(comments.length > 1 || comments.some(comment => comment.replies && comment.replies.length > 1)) && (
                        <div className="mt-4 text-center">
                          <Button
                            onClick={handleJoinDiscussion}
                            variant="outline"
                            size="sm"
                            className="w-full bg-white hover:bg-gray-50"
                          >
                            Join Discussion to see more comments
                          </Button>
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
        onClose={() => setConfirmationModal({ 
          isOpen: false, 
          type: null,
          id: null,
          commentId: null,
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
  const { isSignedIn } = useAuthSafe()
  const [showSignInPrompt, setShowSignInPrompt] = useState(false)
  const [flash, setFlash] = useState('')
  
  const handleVoteClick = async (value: number) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true)
      return
    }
    
    const newCounts = await handleVote(value)
    if (newCounts) {
      onVoteUpdate(newCounts)
      setFlash(value === 1 ? 'up' : 'down')
      setTimeout(() => setFlash(''), 350)
    }
  }
  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick(1)}
          animate={{ 
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.1 } }}
          className="font-mono text-sm min-w-[2.5em] text-center bg-transparent border-none p-0 m-0 cursor-pointer focus:outline-none"
          style={{ background: 'none' }}
        >
          ↑ {upvotes}
        </motion.button>
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick(-1)}
          animate={{ 
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.1 } }}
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