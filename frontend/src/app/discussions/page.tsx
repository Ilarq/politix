"use client";

import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams, usePathname } from 'next/navigation';
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { useVotingSync } from '@/contexts/voting-sync-context';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { generateApiUserId } from '@/lib/user-id-manager';
import { formatTimeAgo, safeRender, capitalizeAuthorName } from '@/lib/utils';
import { Send, Trash2, X, Flag, Pin, Search, CheckCircle } from 'lucide-react';
import { UserReplyVoteButtons } from '@/components/ui/user-reply-vote-buttons';

// Helper function to clean author name by removing political affiliation suffix
const cleanAuthorName = (author: string | undefined) => {
  if (!author) return 'Anonymous';
  // Remove anything after the first | (political affiliation)
  return author.split('|')[0];
};

// Import the new clean political affiliation badge component
import { PoliticalAffiliationBadge } from '@/components/ui/political-affiliation-badge';
import { ReferralBadge } from '@/components/ui/referral-badge';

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
import { useCommentVote } from '@/hooks/use-comment-vote';
import { useVote } from '@/hooks/use-vote';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { SignInPrompt } from '@/components/ui/signin-prompt';
import { useAuthNotification } from '@/hooks/use-auth-notification';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { BackButton } from '@/components/ui/back-button';
import { ArticleModal } from '@/components/ui/article-modal';
import { DiscussionVoteButtons } from '@/components/ui/discussion-vote-buttons';

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  userId: string;
  author?: string;
  user?: {
    username: string;
    politicalAffiliation: string | null;
  };
  replies?: Comment[];
  votes?: { value: number }[];
  parent?: {
    id: string;
    author?: string;
    user?: {
      username: string;
    };
  };
}

interface Post {
  id: string;
  title: string;
  content: string;
  type: string;
  createdAt: string;
}

interface Article {
  id: string;
  title: string;
  content: string;
  source: string;
  url: string;
  publishedAt: string;
  upvotes: number;
  downvotes: number;
}

// Recursive component for rendering nested replies in discussions
function DiscussionReplyComponent({ 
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
  reply: Comment;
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
    <div className="bg-gray-50 rounded-lg p-3 border-l-2 border-gray-300">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center">
          <span className="font-semibold text-xs text-gray-600 mr-2">
            {safeRender(cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous')}
          </span>
          <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(reply, user, getPreference)} />
          <ReferralBadge referralCount={(reply.user as any)?.referralCount} />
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
            {(() => {
              // Check if user can delete this reply
            let canDelete = false;
            
            if (isSignedIn && user?.id) {
              // Check all possible ID fields (handle different data structures)
              const replyUserId = reply.userId || (reply as any).user_id || (reply.user as any)?.id || '';
              
              // Convert to strings for comparison to handle different types
              if (replyUserId && String(replyUserId) === String(user.id)) {
                canDelete = true;
              }
            }
            
            // Fallback check: no userId but author matches current user
            if (!canDelete && isSignedIn && (!reply.userId && !(reply as any).user_id && !(reply.user as any)?.id)) {
              const currentUsername = user?.username || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split('@')[0];
              const replyAuthor = reply.author?.split('|')[0]; // Remove political affiliation suffix
              
              if (currentUsername && replyAuthor && 
                  (currentUsername.toLowerCase() === replyAuthor.toLowerCase() ||
                   currentUsername.toLowerCase() === 'buntiy' && replyAuthor.toLowerCase() === 'buntiy' ||
                   currentUsername.toLowerCase() === 'daniel' && replyAuthor.toLowerCase() === 'daniel')) {
                canDelete = true;
              }
            }
            
            return canDelete ? (
              <button
                onClick={() => handleDeleteComment(reply.id)}
                className="p-1 hover:bg-gray-100 rounded transition-colors group"
                aria-label="Delete reply"
              >
                <Trash2 size={12} className="text-gray-400 group-hover:text-red-600 transition-colors" />
              </button>
            ) : null;
          })()}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="text-sm text-gray-700 flex-1 whitespace-pre-wrap">{reply.content}</div>
        <div className="flex items-center gap-2">
          <UserReplyVoteButtons
            replyId={reply.id}
            initialUpvotes={commentVotes[reply.id]?.upvotes || 0}
            initialDownvotes={commentVotes[reply.id]?.downvotes || 0}
            onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [reply.id]: newCounts }))}
          />
          <button
            onClick={() => {
              // Redirect to report page with query parameters
              const params = new URLSearchParams({
                questionId: reply.id,
                username: reply.author || reply.user?.username || 'Anonymous',
                content: reply.content,
                type: 'reply'
              });
              
              window.location.href = `/report?${params.toString()}`;
            }}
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
          className="text-xs text-blue-600 hover:text-blue-800 transition-colors"
        >
          Reply
        </button>
      </div>

      {/* Reply form for this reply */}
      {replyingTo === reply.id && (
        <form onSubmit={handleSubmitReply} className="mt-3 flex gap-2 items-center">
          <input
            ref={(el) => {
              if (el && replyingTo === reply.id) {
                el.focus();
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }}
            type="text"
            className="flex-1 border border-gray-200 rounded px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:border-gray-400 transition-colors"
            placeholder="Write a reply..."
            value={replyContent}
            onChange={(e) => setReplyContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmitReply(e);
              }
            }}
          />
          <button
            type="submit"
            disabled={isSubmittingReply || !replyContent.trim()}
            className="px-3 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:bg-gray-400 disabled:text-gray-200 disabled:cursor-not-allowed transition-colors"
          >
            {isSubmittingReply ? 'Posting...' : 'Reply'}
          </button>
          <button
            type="button"
            onClick={handleCancelReply}
            className="px-3 py-2 bg-gray-200 text-gray-700 rounded text-sm hover:bg-gray-300 transition-colors"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Nested replies */}
      {reply.replies && Array.isArray(reply.replies) && reply.replies.length > 0 && (
        <div className="ml-4 mt-3 space-y-3">
          {reply.replies.map((nestedReply: Comment) => (
            <DiscussionReplyComponent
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

export default function DiscussionsPage() {
  const searchParams = useSearchParams();
  const postId = searchParams.get('postId');
  const effectiveTitle = searchParams.get('article');
  const articleId = searchParams.get('id');
  
  const { isSignedIn, getToken } = useAuthSafe();
  const { user } = useUserSafe();
  const { getPreference, setPreference } = useUserPreferences();
  const { handleAuthAction } = useAuthNotification();
  
  // UI State for discussions and interactions
  const [post, setPost] = useState<any>(null)
  const [article, setArticle] = useState<any>(null)
  const [showArticleModal, setShowArticleModal] = useState(false)
  const [reportData, setReportData] = useState<{
    commentId?: string;
    questionId?: string;
    username?: string;
    content?: string;
    type?: 'comment' | 'vote' | 'interact';
  } | null>(null)
  const [reportForm, setReportForm] = useState<{ email: string; message: string }>({ email: '', message: '' })
  const [showReportModal, setShowReportModal] = useState(false)
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)
  const [signInAction, setSignInAction] = useState<'comment' | 'vote' | 'interact'>('comment')
  const [articleFilter, setArticleFilter] = useState('')
  const [sortedArticles, setSortedArticles] = useState<any[]>([])
  const [commentFilter, setCommentFilter] = useState('')
  const [sortedComments, setSortedComments] = useState<any[]>([])
  const [isJoiningDiscussion, setIsJoiningDiscussion] = useState(false)
  
  // Debug Clerk authentication
  useEffect(() => {
    // Authentication state monitoring
  }, [isSignedIn, user]);
  
  // Add a loading state to wait for Clerk to finish loading
  const [clerkLoaded, setClerkLoaded] = useState(false);
  
  useEffect(() => {
    // Wait for Clerk to finish loading
    const timer = setTimeout(() => {
      setClerkLoaded(true);
    }, 1000); // Give Clerk 1 second to load
    
    return () => clearTimeout(timer);
  }, []);

  // Server-side state for discussions
  const [articleDiscussions, setArticleDiscussions] = useState<any[]>([]);
  const [commentVotes, setCommentVotes] = useState<Record<string, { upvotes: number; downvotes: number }>>({});
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState('');
  // Initialize loading as true if we have articleId or postId (user clicked from search)
  const [loading, setLoading] = useState(() => !!(articleId || postId));
  const [submitting, setSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedDiscussion, setSelectedDiscussion] = useState<any>(null);
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    type: 'discussion' | 'comment' | 'user-question' | 'user-answer' | null;
    id: string | null;
    title: string;
    message: string;
  }>({
    isOpen: false,
    type: null,
    id: null,
    title: '',
    message: ''
  });
  // Initialize activeTab from localStorage or default to 'articles'
  const [activeTab, setActiveTab] = useState<'articles' | 'users'>(() => {
    if (typeof window !== 'undefined') {
      const savedTab = localStorage.getItem('discussions-active-tab');
      return (savedTab === 'articles' || savedTab === 'users') ? savedTab : 'articles';
    }
    return 'articles';
  });
  const [commentInput, setCommentInput] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  // Get username from Clerk user data or generate for anonymous users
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
    
    // For anonymous users, generate a consistent username
    if (typeof window !== 'undefined') {
      let anonymousUsername = localStorage.getItem('anonymousUsername');
      if (!anonymousUsername) {
        // Generate a random but consistent username
        const adjectives = ['Cool', 'Smart', 'Wise', 'Bold', 'Swift', 'Bright', 'Sharp', 'Quick', 'Strong', 'Kind'];
        const nouns = ['User', 'Thinker', 'Reader', 'Voter', 'Citizen', 'Member', 'Guest', 'Friend', 'Voice', 'Mind'];
        const randomAdj = adjectives[Math.floor(Math.random() * adjectives.length)];
        const randomNoun = nouns[Math.floor(Math.random() * nouns.length)];
        const randomNum = Math.floor(Math.random() * 1000);
        anonymousUsername = `${randomAdj}${randomNoun}${randomNum}`;
        localStorage.setItem('anonymousUsername', anonymousUsername);
      }
      return anonymousUsername;
    }
    
    return 'Anonymous';
  };

  // NO LOCAL STATE - Server-side only

  // NO LOCAL STATE - Server-side only
  // NO LOCAL STATE - Server-side only


  // Save activeTab to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('discussions-active-tab', activeTab);
    }
  }, [activeTab]);

  // Only reset tab when user navigates to a different page (not on refresh)
  const pathname = usePathname();
  useEffect(() => {
    // Only reset tab when pathname changes to a different page
    if (pathname !== '/discussions') {
      setActiveTab('articles');
      if (typeof window !== 'undefined') {
        localStorage.setItem('discussions-active-tab', 'articles');
      }
    }
  }, [pathname]);

  useEffect(() => {
    // Ensure loading state is set immediately when articleId/postId is present
    if (postId || articleId) {
      setLoading(true);
    }
    
    if (postId) {
      fetchPost();
      fetchComments();
    } else if (articleId) {
      // Try to fetch article details first
      fetchArticleDetails();
      fetchArticleComments();
    }
    // Don't fetch discussions here to prevent race conditions
  }, [postId, articleId]);

  // Listen for report question events from UserQuestionCard
  useEffect(() => {
    const handleReportQuestionEvent = (event: CustomEvent) => {
      const { questionId, author, title, content } = event.detail;
      handleReportQuestion(questionId, author, title, content);
    };

    window.addEventListener('reportQuestion', handleReportQuestionEvent as EventListener);
    
    return () => {
      window.removeEventListener('reportQuestion', handleReportQuestionEvent as EventListener);
    };
  }, []);

  // Add discussion to user's list when they join
  const addDiscussionToUserList = async (effectiveTitle: string, articleId: string) => {
    if (!effectiveTitle || !articleId) {
      return;
    }
    
    // Wait for Clerk to finish loading AND user to be signed in
    if (!clerkLoaded || !isSignedIn) {
      return;
    }
    
    try {
      // NO LOCAL STATE CHECK - Server handles duplicates
      
      // Create new discussion entry for user
      const newUserDiscussion = {
        id: `user-disc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        title: effectiveTitle,
        content: `Discussion about: ${effectiveTitle}`,
        articleId: articleId,
        author: user?.username || user?.firstName || 'Anonymous',
        createdAt: new Date().toISOString(),
        upvotes: 0,
        downvotes: 0,
        commentCount: 0,
        topComment: null,
        type: 'user'  // Use 'user' type for article discussions
      };
      
      // Save to backend first
      try {
        const response = await fetch('/api/discussions/user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: effectiveTitle,
            content: `Discussion about: ${effectiveTitle}`,
            articleId: articleId,
            type: 'user'  // Use 'user' type for article discussions
          }),
        });
        
        if (response.ok) {
          const result = await response.json();
          // Use the discussion returned from the backend
          const savedDiscussion = result.discussion || newUserDiscussion;
          
          // Normalize field names for consistency
          const normalizedDiscussion = {
            ...savedDiscussion,
            articleId: savedDiscussion.article_id || savedDiscussion.articleId,
            createdAt: savedDiscussion.created_at || savedDiscussion.createdAt,
            commentCount: savedDiscussion.comment_count || savedDiscussion.commentCount,
            topComment: savedDiscussion.top_comment || savedDiscussion.topComment
          };
          
          // NO LOCAL STATE ADDITION - Let server handle everything
          
          // Refresh discussions from server to get updated list
          setTimeout(() => {
            fetchArticleDiscussions();
          }, 1000);
        }
      } catch (error) {
      }
      
    } catch (error) {
    }
  };


  // NO MORE LOCAL DISCUSSION MANAGEMENT - Server-side only

  // Fetch discussions on page load, when authentication state changes, and when activeTab changes
  useEffect(() => {
    if (activeTab === 'articles') {
      fetchArticleDiscussions();
    }
  }, [isSignedIn, activeTab]); // Fetch when auth state changes or tab changes

  // Refresh vote counts when user returns to the page
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && isSignedIn) {
        // Page became visible, refresh discussions to get updated vote counts
        fetchArticleDiscussions();
      }
    };

    const handleFocus = () => {
      if (isSignedIn) {
        // Window gained focus, refresh discussions to get updated vote counts
        fetchArticleDiscussions();
      }
    };

    const handleVoteUpdate = () => {
      // Custom event fired when votes are updated elsewhere
      if (isSignedIn) {
        fetchArticleDiscussions();
      }
    };

    // Also listen for popstate (browser back/forward navigation)
    const handlePopState = () => {
      if (isSignedIn) {
        // Small delay to ensure navigation is complete
        setTimeout(() => {
          fetchArticleDiscussions();
        }, 300);
      }
    };

    // Also listen for when the page becomes visible after navigation
    // This handles cases where user navigates back from a discussion page
    const handlePageShow = () => {
      if (isSignedIn && document.visibilityState === 'visible') {
        // Refresh discussions when page becomes visible
        setTimeout(() => {
          fetchArticleDiscussions();
        }, 200);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('voteUpdated', handleVoteUpdate);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('voteUpdated', handleVoteUpdate);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [isSignedIn]);

  // Retry adding discussions when Clerk finishes loading
  useEffect(() => {
    // Disabled automatic discussion creation - users should manually create discussions
    // if (clerkLoaded && isSignedIn && articleId && effectiveTitle) {
    //   addDiscussionToUserList(effectiveTitle, articleId);
    // }
  }, [clerkLoaded, isSignedIn, articleId, effectiveTitle]);

  // Discussions are fetched when authentication state changes (line 540)

  // Filter and sort discussions based on articleId and filter settings
  useEffect(() => {
    let filtered = articleDiscussions;
    
    // Only filter by articleId if we're in the articles tab AND articleId is provided
    // This allows users to see all their joined discussions when no specific article is selected
    if (articleId && activeTab === 'articles') {
      filtered = articleDiscussions.filter(discussion => 
        discussion.articleId === articleId || discussion.article_id === articleId
      );
    }
    // If no articleId, show all discussions in the articles tab
    
    
    // Sort based on filter setting
    const sorted = [...filtered].sort((a, b) => {
      switch (articleFilter) {
        case 'popular':
          return (b.upvotes || 0) - (a.upvotes || 0);
        case 'recent':
          return new Date(b.createdAt || b.created_at).getTime() - new Date(a.createdAt || a.created_at).getTime();
        case 'oldest':
          return new Date(a.createdAt || a.created_at).getTime() - new Date(b.createdAt || b.created_at).getTime();
        default:
          return new Date(b.createdAt || b.created_at).getTime() - new Date(a.createdAt || a.created_at).getTime();
      }
    });
    
    setSortedArticles(sorted);
  }, [articleDiscussions, articleId, articleFilter, activeTab]);

  // Filter and sort comments based on filter settings
  useEffect(() => {
    let filtered = comments;
    
    // Filter by search term if provided
    if (commentFilter.trim()) {
      const searchLower = commentFilter.toLowerCase();
      filtered = comments.filter(comment => 
        comment.content.toLowerCase().includes(searchLower) ||
        (comment.author && comment.author.toLowerCase().includes(searchLower)) ||
        (comment.user?.username && comment.user.username.toLowerCase().includes(searchLower))
      );
    }
    
    // Sort based on filter setting (default to recent)
    const sorted = [...filtered].sort((a, b) => {
      switch (commentFilter) {
        case 'popular':
          return (b.votes?.length || 0) - (a.votes?.length || 0);
        case 'recent':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
    
    setSortedComments(sorted);
  }, [comments, commentFilter]);


  const fetchPost = async () => {
    try {
      const res = await fetch(`/api/posts/${postId}`);
      if (!res.ok) throw new Error('Failed to fetch post');
      const data = await res.json();
      setPost(data);
      
      // Disabled automatic discussion creation - users should manually create discussions
      // addDiscussionToUserList(data.title, data.id);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch post');
    }
  };

  const fetchArticleDetails = async () => {
    setLoading(true);
    setError(''); // Clear any previous errors
    
    // If no articleId, create a placeholder from effectiveTitle
    if (!articleId) {
      if (effectiveTitle) {
        setArticle({
          id: 'unknown',
          title: effectiveTitle,
          content: `Discussion about: ${effectiveTitle}`,
          source: 'Discussion Topic',
          url: '#',
          publishedAt: new Date().toISOString(),
          upvotes: 0,
          downvotes: 0
        });
        
        // Disabled automatic discussion creation - users should manually create discussions
        // addDiscussionToUserList(effectiveTitle, 'unknown');
      } else {
        setError('No article ID or title provided');
      }
      setLoading(false);
      return;
    }
    
    
    try {
      // Include title in query params to help with article lookup
      const titleParam = effectiveTitle ? `?title=${encodeURIComponent(effectiveTitle)}` : '';
      const fullUrl = `/api/posts/${articleId}${titleParam}`;
      const res = await fetch(fullUrl);
      
      if (res.ok) {
        const data = await res.json();
        
        // Check if this is the "Article Not Found" response
        if (data.title === 'Article Not Found' || data.content === 'This article could not be loaded.') {
          setError('Article not found - this is a standalone discussion topic');
          return;
        }
        
        // Prioritize newsUrl, then url, ensure we get the real article URL
        const articleUrl = data.newsUrl || data.url || '#';
        
        // ALWAYS fetch fresh vote counts from the same endpoint the home page uses
        // This ensures vote counts match between pages
        let freshVoteCounts = { upvotes: 0, downvotes: 0 };
        try {
          const articleIdForVotes = data.id || articleId;
          if (articleIdForVotes) {
            const voteResponse = await fetch(`/api/vote/${articleIdForVotes}?t=${Date.now()}`);
            if (voteResponse.ok) {
              const voteData = await voteResponse.json();
              freshVoteCounts = { 
                upvotes: voteData.upvotes || 0, 
                downvotes: voteData.downvotes || 0 
              };
            } else {
              // Fallback to data from article API
              freshVoteCounts = { upvotes: data.upvotes || 0, downvotes: data.downvotes || 0 };
            }
          }
        } catch (voteError) {
          // Fallback to data from article API
          freshVoteCounts = { upvotes: data.upvotes || 0, downvotes: data.downvotes || 0 };
        }
        
        setArticle({
          id: data.id,
          title: data.title,
          content: data.content || data.description,
          source: data.newsSource || data.source?.name || 'Unknown',
          url: articleUrl,
          publishedAt: data.createdAt || data.publishedAt,
          upvotes: freshVoteCounts.upvotes,
          downvotes: freshVoteCounts.downvotes,
          imageUrl: data.imageUrl || null
        });
        
      } else {
        // If article not found in database, try to fetch from search API
        if (res.status === 404 && effectiveTitle) {
          try {
            // Try to fetch from the search API using the article title
            const searchResponse = await fetch(`/api/search?q=${encodeURIComponent(effectiveTitle)}&limit=1`);
            
            if (searchResponse.ok) {
              const searchData = await searchResponse.json();
              
              if (searchData.success && searchData.results && searchData.results.length > 0) {
                const foundArticle = searchData.results[0];
                
                // ALWAYS fetch fresh vote counts from the same endpoint the home page uses
                // This ensures vote counts match between pages
                let freshVoteCounts = { upvotes: 0, downvotes: 0 };
                try {
                  if (foundArticle.id) {
                    const voteResponse = await fetch(`/api/vote/${foundArticle.id}?t=${Date.now()}`);
                    if (voteResponse.ok) {
                      const voteData = await voteResponse.json();
                      freshVoteCounts = { 
                        upvotes: voteData.upvotes || 0, 
                        downvotes: voteData.downvotes || 0 
                      };
                    } else {
                      // Fallback to data from search API
                      freshVoteCounts = { upvotes: foundArticle.upvotes || 0, downvotes: foundArticle.downvotes || 0 };
                    }
                  }
                } catch (voteError) {
                  // Fallback to data from search API
                  freshVoteCounts = { upvotes: foundArticle.upvotes || 0, downvotes: foundArticle.downvotes || 0 };
                }
                
                // Use the real article content from search API
                setArticle({
                  id: foundArticle.id,
                  title: foundArticle.title,
                  content: foundArticle.description || foundArticle.content || `Discussion about: ${effectiveTitle}`,
                  source: foundArticle.source?.name || foundArticle.source || 'Unknown Source',
                  url: foundArticle.url || '#',
                  publishedAt: foundArticle.publishedAt || new Date().toISOString(),
                  upvotes: freshVoteCounts.upvotes,
                  downvotes: freshVoteCounts.downvotes,
                  imageUrl: foundArticle.imageUrl || foundArticle.image || null
                });
                
                // Clear any previous errors since we're showing content
                setError('');
                return;
              } else {
                // Fallback to placeholder if search also fails
                setArticle({
                  id: articleId || 'unknown',
                  title: effectiveTitle || 'Discussion Topic',
                  content: `Discussion about: ${effectiveTitle || 'this topic'}`,
                  source: 'Discussion Topic',
                  url: '#',
                  publishedAt: new Date().toISOString(),
                  upvotes: 0,
                  downvotes: 0
                });
                setError('');
                return;
              }
            } else {
              // Fallback to placeholder if search API fails
              setArticle({
                id: articleId || 'unknown',
                title: effectiveTitle || 'Discussion Topic',
                content: `Discussion about: ${effectiveTitle || 'this topic'}`,
                source: 'Discussion Topic',
                url: '#',
                publishedAt: new Date().toISOString(),
                upvotes: 0,
                downvotes: 0
              });
              setError('');
              return;
            }
          } catch (searchError) {
            // Fallback to placeholder if search API throws error
            setArticle({
              id: articleId || 'unknown',
              title: effectiveTitle || 'Discussion Topic',
              content: `Discussion about: ${effectiveTitle || 'this topic'}`,
              source: 'Discussion Topic',
              url: '#',
              publishedAt: new Date().toISOString(),
              upvotes: 0,
              downvotes: 0
            });
            setError('');
            return;
          }
        } else {
          // Only log error for non-404 cases
          setError('Failed to fetch article details');
        }
      }
    } catch (err) {
      // Try to fetch from search API if we have a title
      if (effectiveTitle) {
        try {
          const searchResponse = await fetch(`/api/search?q=${encodeURIComponent(effectiveTitle)}&limit=1`);
          
          if (searchResponse.ok) {
            const searchData = await searchResponse.json();
            
            if (searchData.success && searchData.results && searchData.results.length > 0) {
              const foundArticle = searchData.results[0];
              
              // Use the real article content from search API
              setArticle({
                id: foundArticle.id,
                title: foundArticle.title,
                content: foundArticle.description || foundArticle.content || `Discussion about: ${effectiveTitle}`,
                source: foundArticle.source?.name || foundArticle.source || 'Unknown Source',
                url: foundArticle.url || '#',
                publishedAt: foundArticle.publishedAt || new Date().toISOString(),
                upvotes: foundArticle.upvotes || 0,
                downvotes: foundArticle.downvotes || 0
              });
              
              setError('');
              return;
            } else {
            }
          } else {
          }
        } catch (searchError) {
        }
      }
      
      // Fallback to placeholder if search API also fails
      setArticle({
        id: articleId || 'unknown',
        title: effectiveTitle || 'Discussion Topic',
        content: `Discussion about: ${effectiveTitle || 'this topic'}`,
        source: 'Discussion Topic',
        url: '#',
        publishedAt: new Date().toISOString(),
        upvotes: 0,
        downvotes: 0
      });
      
      // Clear any previous errors since we're showing content
      setError('');
    } finally {
      setLoading(false);
    }
  };

  const fetchArticleComments = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/comments/post/${articleId}`);
      if (!res.ok) throw new Error('Failed to fetch comments');
      const data = await res.json();
      
      // Handle the new Supabase API response format
      const commentsArray = Array.isArray(data) ? data : (data.comments || []);
      
      // Fetch vote counts for each comment and reply in parallel
      const allCommentIds = [...commentsArray.map((c: Comment) => c.id)];
      commentsArray.forEach((comment: Comment) => {
        if (comment.replies) {
          allCommentIds.push(...comment.replies.map((r: Comment) => r.id));
        }
      });

      const votesPromises = allCommentIds.filter(commentId => commentId).map(async (commentId: string) => {
        const resp = await fetch(`/api/comments/${commentId}/votes`);
        if (resp.ok) {
          const response = await resp.json();
          // Handle the wrapped response format: {success: true, data: {upvotes, downvotes, ...}}
          const votes = response.success && response.data ? response.data : response;
          return { commentId, votes };
        }
        return { commentId, votes: { upvotes: 0, downvotes: 0 } };
      });

      const votesResults = await Promise.all(votesPromises);
      const votesObj = votesResults.reduce((acc, { commentId, votes }) => {
        acc[commentId] = votes;
        return acc;
      }, {} as Record<string, { upvotes: number; downvotes: number }>);

      setComments(commentsArray);
      setCommentVotes(votesObj);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch comments');
    } finally {
      setLoading(false);
    }
  };

  const fetchArticleDiscussions = async () => {
    try {
      setLoading(true);
      const token = await getToken();
      
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      
      // Add persistent user ID to headers for anonymous users
      const persistentUserId = generateApiUserId(user?.id, isSignedIn);
      headers['x-persistent-user-id'] = persistentUserId;
      
      
      // Fetch all global discussions with cache-busting timestamp
      const res = await fetch(`/api/discussions/user?t=${Date.now()}`, {
        headers,
      });
        
        if (res.ok) {
        const response = await res.json();
        const data = response.discussions || response || [];
        
        // Ensure data is an array before processing
        const discussionsArray = Array.isArray(data) ? data : [];
        
        // Normalize field names for consistency
        const normalizedDiscussions = discussionsArray.map((discussion: any) => ({
          ...discussion,
          articleId: discussion.article_id || discussion.articleId,
          createdAt: discussion.created_at || discussion.createdAt,
          commentCount: discussion.comment_count || discussion.commentCount,
          topComment: discussion.top_comment || discussion.topComment
        }));
        
        // Fetch vote counts for top comments and check participation status
        const discussionsWithVotesAndParticipation = await Promise.all(
          normalizedDiscussions.map(async (discussion: any) => {
            let updatedDiscussion = { ...discussion };
            
            // Check participation status
            if (persistentUserId) {
              try {
                const participationRes = await fetch(`/api/discussions/participants?discussionId=${discussion.id}`, {
                  headers: {
                    'x-persistent-user-id': persistentUserId
                  }
                });
                if (participationRes.ok) {
                  const participation = await participationRes.json();
                  updatedDiscussion.hasJoined = participation.hasJoined;
                  updatedDiscussion.joinedAt = participation.joinedAt;
                }
              } catch (error) {
                updatedDiscussion.hasJoined = false;
              }
            } else {
              updatedDiscussion.hasJoined = false;
            }
            
            // Fetch vote counts for top comments
            if (discussion.topComment && discussion.topComment.id) {
              try {
                const voteRes = await fetch(`/api/comments/${discussion.topComment.id}/votes`);
                if (voteRes.ok) {
                  const votes = await voteRes.json();
                  // Update comment votes state for real-time updates
                  setCommentVotes(prev => ({
                    ...prev,
                    [discussion.topComment.id]: votes
                  }));
                  updatedDiscussion.topComment = {
                    ...discussion.topComment,
                    upvotes: votes.upvotes,
                    downvotes: votes.downvotes
                  };
                }
              } catch (error) {
              }
            }
            
            return updatedDiscussion;
          })
        );
        
        // DIRECT SERVER DATA - NO LOCAL STATE
        setArticleDiscussions(discussionsWithVotesAndParticipation);
      } else {
        const errorText = await res.text();
      }
    } catch (err: any) {
      } finally {
        setLoading(false);
      }
  };

  const handleDeleteDiscussion = (discussionId: string) => {
    setConfirmationModal({
      isOpen: true,
      type: 'discussion',
      id: discussionId,
      title: 'Leave Discussion',
      message: 'Are you sure you want to leave this discussion? This action cannot be undone.'
    });
  };

  const confirmDeleteDiscussion = async () => {
    if (!confirmationModal.id) return;
    
    setIsDeleting(true);
    try {
      const token = await getToken();
      
      // Use centralized user ID manager for consistent user identification
      const persistentUserId = generateApiUserId(user?.id, isSignedIn);
      
      
      const res = await fetch(`/api/discussions/user`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          discussionId: confirmationModal.id,
          persistentUserId: persistentUserId
        }),
        });
        
        if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to leave discussion');
      }
      
        const responseData = await res.json();
        
        // Refresh from server to get updated list
        setTimeout(() => {
          fetchArticleDiscussions();
        }, 500);
        
        toast.success('Left discussion successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to leave discussion');
    } finally {
      setIsDeleting(false);
      setConfirmationModal({ isOpen: false, type: null, id: null, title: '', message: '' });
    }
  };

  const fetchComments = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/comments/post/${postId}`);
      if (!res.ok) throw new Error('Failed to fetch comments');
      const data = await res.json();
      
      // Handle the new Supabase API response format
      const commentsArray = Array.isArray(data) ? data : (data.comments || []);
      
      // Fetch vote counts for each comment and reply in parallel
      const allCommentIds = [...commentsArray.map((c: Comment) => c.id)];
      commentsArray.forEach((comment: Comment) => {
        if (comment.replies) {
          allCommentIds.push(...comment.replies.map((r: Comment) => r.id));
        }
      });

      const votesPromises = allCommentIds.filter(commentId => commentId).map(async (commentId: string) => {
        const resp = await fetch(`/api/comments/${commentId}/votes`);
        if (resp.ok) {
          const response = await resp.json();
          // Handle the wrapped response format: {success: true, data: {upvotes, downvotes, ...}}
          const votes = response.success && response.data ? response.data : response;
          return { commentId, votes };
        }
        return { commentId, votes: { upvotes: 0, downvotes: 0 } };
      });

      const votesResults = await Promise.all(votesPromises);
      const votesObj = votesResults.reduce((acc, { commentId, votes }) => {
        acc[commentId] = votes;
        return acc;
      }, {} as Record<string, { upvotes: number; downvotes: number }>);

      // Update state in a single batch
      setComments(commentsArray);
      setCommentVotes(votesObj);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch comments');
    } finally {
      setLoading(false);
    }
  };

  const getTotalReplyCount = (comments: Comment[]): number => {
    let count = 0;
    const countReplies = (replies: Comment[]) => {
      replies.forEach(reply => {
        count++;
        if (reply.replies && reply.replies.length > 0) {
          countReplies(reply.replies);
        }
      });
    };
    countReplies(comments);
    return count;
  };

  const loadUserDiscussionReplies = async (discussionId: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/discussions/user-replies?discussionId=${discussionId}&t=${Date.now()}`);
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.replies) {
          // Convert user discussion replies to the same format as comments
          const allReplies = data.replies.map((reply: any) => ({
            id: reply.id,
            content: reply.content,
            author: reply.author,
            userId: reply.userId || reply.user_id || (reply.user as any)?.id || '',
            user_id: reply.user_id || reply.userId || (reply.user as any)?.id || '', // Keep both for compatibility
            created_at: reply.created_at,
            createdAt: reply.created_at,
            timestamp: reply.created_at,
            upvotes: reply.upvotes,
            downvotes: reply.downvotes,
            parent_reply_id: reply.parent_reply_id,
            replies: [],
            user: reply.user || { 
              username: reply.author,
              politicalAffiliation: reply.political_affiliation || 'Not Affiliated' 
            }
          }));

          // Build hierarchical structure (same as individual discussion page)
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
          
          // Update commentVotes state with vote counts from replies
          const votesObj = allReplies.reduce((acc: Record<string, { upvotes: number; downvotes: number }>, reply: any) => {
            acc[reply.id] = {
              upvotes: reply.upvotes || 0,
              downvotes: reply.downvotes || 0
            };
            return acc;
          }, {} as Record<string, { upvotes: number; downvotes: number }>);
          
          setComments(hierarchicalReplies);
          setCommentVotes(votesObj);
        } else {
          setComments([]);
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        setError('Failed to load replies');
        setComments([]);
      }
    } catch (error) {
      setError('Failed to load replies');
      setComments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDiscussion = (discussion: any) => {
    
    setSelectedDiscussion(discussion);
    
    // Clear any existing comments first
    setComments([]);
    setCommentVotes({});
    
    // If it's a user discussion, load its replies
    if (discussion.type === 'user') {
      loadUserDiscussionReplies(discussion.id);
    } else {
      // For regular discussions, load comments based on the discussion's article_id
      if (discussion.article_id) {
        // Generate UUID for the article_id (same as we do for articles)
        const crypto = require('crypto');
        const hash = crypto.createHash('md5').update(discussion.article_id).digest('hex');
        const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
        
        // Load comments for this article
        fetchCommentsForArticle(uuidArticleId);
      }
    }
  };

  const fetchCommentsForArticle = async (articleId: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/comments/post/${articleId}`);
      if (!res.ok) throw new Error('Failed to fetch comments');
      const data = await res.json();
      
      // Handle the new Supabase API response format
      const commentsArray = Array.isArray(data) ? data : (data.comments || []);
      
      // Fetch vote counts for each comment and reply in parallel
      const allCommentIds = [...commentsArray.map((c: Comment) => c.id)];
      commentsArray.forEach((comment: Comment) => {
        if (comment.replies) {
          allCommentIds.push(...comment.replies.map((r: Comment) => r.id));
        }
      });

      const votesPromises = allCommentIds.filter(commentId => commentId).map(async (commentId: string) => {
        const resp = await fetch(`/api/comments/${commentId}/votes`);
        if (resp.ok) {
          const response = await resp.json();
          // Handle the wrapped response format: {success: true, data: {upvotes, downvotes, ...}}
          const votes = response.success && response.data ? response.data : response;
          return { commentId, votes };
        }
        return { commentId, votes: { upvotes: 0, downvotes: 0 } };
      });

      const votesResults = await Promise.all(votesPromises);
      const votesObj = votesResults.reduce((acc, { commentId, votes }) => {
        acc[commentId] = votes;
        return acc;
      }, {} as Record<string, { upvotes: number; downvotes: number }>);

      // Update state in a single batch
      setComments(commentsArray);
      setCommentVotes(votesObj);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch comments');
    } finally {
      setLoading(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // If a discussion is selected, we're adding a reply to that discussion
    if (selectedDiscussion) {
      
      if (!commentInput.trim()) return;
      
      setSubmitting(true);
      setError('');
      
      const username = getDisplayUsername();
      const politicalAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
      
      // Create optimistic reply
      const optimisticReply = {
        id: 'temp-' + Date.now(),
        content: commentInput,
        createdAt: new Date().toISOString(),
        author: username,
        userId: user?.id || '',
        upvotes: 0,
        downvotes: 0,
        replies: [],
        user: {
          username: username,
          politicalAffiliation: politicalAffiliation,
        },
      } as Comment;
      
      // Add optimistic reply to comments
      React.startTransition(() => {
        setComments(prev => [...prev, optimisticReply]);
        setCommentVotes(prev => ({
          ...prev,
          [optimisticReply.id]: { upvotes: 0, downvotes: 0 }
        }));
      });
      
      const replyToSubmit = commentInput;
      setCommentInput('');
      
      try {
        const response = await fetch('/api/discussions/user-replies', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            content: replyToSubmit,
            discussionId: selectedDiscussion.id,
            parentReplyId: null, // This is a top-level reply to the discussion
            author: username,
            politicalAffiliation: politicalAffiliation
          }),
        });
        
        if (response.ok) {
          const newReply = await response.json();
          if (newReply.reply) {
            // Replace the optimistic reply with the real one
            setComments(prev => prev.map(comment => 
              comment.id === optimisticReply.id ? newReply.reply : comment
            ));
          }
          
          // Refresh replies to update the count
          if (selectedDiscussion) {
            await loadUserDiscussionReplies(selectedDiscussion.id);
          }
          
          toast.success('Reply posted!');
        } else {
          // Remove optimistic reply on error
          setComments(prev => prev.filter(comment => comment.id !== optimisticReply.id));
          setCommentVotes(prev => {
            const newVotes = { ...prev };
            delete newVotes[optimisticReply.id];
            return newVotes;
          });
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
          
          // Show specific error message for table setup
          if (errorData.error && errorData.error.includes('table not set up')) {
            toast.error('Replies feature needs to be set up. Please contact support.');
          } else {
            throw new Error(errorData.error || 'Failed to post reply');
          }
        }
      } catch (err: any) {
        // Remove optimistic reply on error
        setComments(prev => prev.filter(comment => comment.id !== optimisticReply.id));
        setCommentVotes(prev => {
          const newVotes = { ...prev };
          delete newVotes[optimisticReply.id];
          return newVotes;
        });
        setError(err.message || 'Failed to post reply');
        toast.error(err.message || 'Failed to post reply');
      } finally {
        setSubmitting(false);
      }
      return;
    }
    
    // Regular comment submission for articles/posts
    const targetId = postId || articleId;
    if (!commentInput.trim() || !targetId) return;
    
    setSubmitting(true);
    setError('');
    
    const username = getDisplayUsername();
    
    // Get user's political affiliation from Supabase preferences
    const politicalAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');

    // Simplified optimistic comment for faster rendering
    const optimisticComment = {
      id: 'temp-' + Date.now(),
      content: commentInput,
      createdAt: new Date().toISOString(),
      userId: user?.id || '',
      author: `${username}|${politicalAffiliation}`,
      upvotes: 0,
      downvotes: 0,
      replies: [],
      user: {
        username: username,
        politicalAffiliation: politicalAffiliation,
      },
    } as Comment;
    
    // Batch state updates for better performance
    React.startTransition(() => {
      setComments(prev => [...prev, optimisticComment]);
      setCommentVotes(prev => ({
        ...prev,
        [optimisticComment.id]: { upvotes: 0, downvotes: 0 }
      }));
    });
    
    const commentToSubmit = commentInput;
    setCommentInput('');
    
    try {
      const res = await fetch(`/api/comments/post/${targetId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          content: commentToSubmit,
          author: username,
          politicalAffiliation: politicalAffiliation
        }),
      });
      
      if (!res.ok) throw new Error('Failed to post comment');
      
      const newComment = await res.json();
      
      // Update the optimistic comment with the real one (no vote fetching needed)
      setComments(prev => Array.isArray(prev) ? prev.map(c => 
        c.id === optimisticComment.id ? newComment.comment : c
      ) : []);
      
      toast.success('Comment posted!');
    } catch (err: any) {
      // Remove optimistic comment on error
      setComments(prev => prev.filter(c => c.id !== optimisticComment.id));
      setCommentVotes(prev => {
        const newVotes = { ...prev };
        delete newVotes[optimisticComment.id];
        return newVotes;
      });
      setError(err.message || 'Failed to post comment');
      toast.error('Failed to post comment');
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
    if (!replyContent.trim() || !replyingTo) return;

    // Debug logging for reply submission

    setIsSubmittingReply(true);
    try {
      // Get user info for reply
      const username = getDisplayUsername();
      
      // NO LOCAL STORAGE - Server-side only
      const politicalAffiliation = 'Not Affiliated';

      // Determine if this is a user discussion or regular comment reply
      const isUserDiscussion = selectedDiscussion && selectedDiscussion.type === 'user';
      
      let response;
      if (isUserDiscussion) {
        // Get persistent user ID for consistent user identification
        const persistentUserId = generateApiUserId(user?.id, isSignedIn);
        
        // Use the new user discussion reply API
        response = await fetch('/api/discussions/user-replies', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            content: replyContent,
            discussionId: selectedDiscussion.id,
            parentReplyId: replyingTo,
            username: username,
            userId: persistentUserId,
            politicalAffiliation: politicalAffiliation
          }),
        });
      } else {
        // Use the existing comment reply API for regular discussions
        response = await fetch(`/api/comments/reply/${replyingTo}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            content: replyContent,
            author: username,
            politicalAffiliation: politicalAffiliation
          }),
        });
      }

      if (response.ok) {
        const newReply = await response.json();
        
        // For user discussions, skip optimistic updates and always refresh from server
        if (isUserDiscussion && selectedDiscussion) {
          await loadUserDiscussionReplies(selectedDiscussion.id);
        } else if (newReply.reply) {
          // Only use optimistic updates for non-user discussions
          setComments(prev => {
            // Helper function to recursively find and update the parent comment
            const updateCommentReplies = (comments: Comment[]): Comment[] => {
              return comments.map(comment => {
                // Check if this comment is the direct parent
                if (comment.id === replyingTo) {
                  return {
                    ...comment,
                    replies: [...(comment.replies || []), newReply.reply]
                  };
                }
                
                // Recursively check replies for nested replies
                if (comment.replies && comment.replies.length > 0) {
                  const updatedReplies = updateCommentReplies(comment.replies);
                  if (updatedReplies !== comment.replies) {
                    return {
                      ...comment,
                      replies: updatedReplies
                    };
                  }
                }
                
                return comment;
              });
            };
            
            return updateCommentReplies(prev);
          });
        }
        
        setReplyContent('');
        setReplyingTo(null);
        toast.success('Reply posted!');
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        
        // Show specific error message for table setup
        if (errorData.error && errorData.error.includes('table not set up')) {
          toast.error('Replies feature needs to be set up. Please contact support.');
        } else {
          throw new Error(errorData.error || 'Failed to post reply');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to post reply');
      toast.error(err.message || 'Failed to post reply');
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleDeleteComment = (commentId: string) => {
    setConfirmationModal({
      isOpen: true,
      type: 'comment',
      id: commentId,
      title: 'Delete Comment',
      message: 'Are you sure you want to delete this comment? This action cannot be undone.'
    });
  };

  const handleReportComment = (commentId: string, username: string, content: string) => {
    setReportData({ commentId, username, content });
    setShowReportModal(true);
  };

  const handleReportQuestion = (questionId: string, author: string, title: string, content: string) => {
    setReportData({ 
      questionId, 
      username: author, 
      content: `Question: "${title}"\n\nContent: "${content}"` 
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
      
      const reportMessage = reportData.questionId 
        ? `Report for question by ${reportData.username}:\n\nQuestion ID: ${reportData.questionId}\nQuestion Content: "${reportData.content}"\n\nReport Message: ${reportForm.message}`
        : `Report for comment by ${reportData.username}:\n\nComment ID: ${reportData.commentId}\nComment Content: "${reportData.content}"\n\nReport Message: ${reportForm.message}`;
      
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
      toast.error('Failed to submit report');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const confirmDeleteComment = async () => {
    if (!confirmationModal.id) return;
    
    setIsDeleting(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/comments/${confirmationModal.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!res.ok) throw new Error('Failed to delete comment');
      
      setComments(comments.filter(c => c.id !== confirmationModal.id));
      toast.success('Comment deleted');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete comment');
    } finally {
      setIsDeleting(false);
      setConfirmationModal({ isOpen: false, type: null, id: null, title: '', message: '' });
    }
  };

  const handleDeleteUserQuestion = (questionId: string) => {
    setConfirmationModal({
      isOpen: true,
      type: 'user-question',
      id: questionId,
      title: 'Delete Question',
      message: 'Are you sure you want to delete this question? This action cannot be undone.'
    });
  };

  const handleDeleteUserAnswer = (answerId: string) => {
    setConfirmationModal({
      isOpen: true,
      type: 'user-answer',
      id: answerId,
      title: 'Delete Reply',
      message: 'Are you sure you want to delete this reply? This action cannot be undone.'
    });
  };

  const confirmDeleteUserQuestion = async () => {
    if (!confirmationModal.id) return;
    
    setIsDeleting(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/discussions/user-questions-only`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          questionId: confirmationModal.id
        }),
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to delete question');
      }
      
      // NO LOCAL STATE MANIPULATION - Let server handle everything
      // Trigger a refresh of user questions in the UserDiscussionsTab
      window.dispatchEvent(new CustomEvent('refreshUserQuestions'));
      toast.success('Question deleted successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete question');
    } finally {
      setIsDeleting(false);
      setConfirmationModal({ isOpen: false, type: null, id: null, title: '', message: '' });
    }
  };

  const confirmDeleteUserAnswer = async () => {
    if (!confirmationModal.id) return;
    
    setIsDeleting(true);
    try {
      const token = await getToken();
      const res = await fetch(`/api/discussions/user-answers/${confirmationModal.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!res.ok) throw new Error('Failed to delete reply');
      
      // NO LOCAL STATE MANIPULATION - Let server handle everything
      
      // Also trigger a refresh of user questions in the UserDiscussionsTab
      window.dispatchEvent(new CustomEvent('refreshUserQuestions'));
      toast.success('Reply deleted successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete reply');
    } finally {
      setIsDeleting(false);
      setConfirmationModal({ isOpen: false, type: null, id: null, title: '', message: '' });
    }
  };

  const handlePinDiscussion = async (discussionId: string, pinned: boolean) => {
    const canProceed = handleAuthAction('interact', () => {
      // This will only run if user is signed in
    });
    
    if (!canProceed) {
      return;
    }

    try {
      const token = await getToken();
      const response = await fetch(`/api/discussions/${discussionId}/pin`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ pinned }),
      });

      if (response.ok) {
        // NO LOCAL STATE MANIPULATION - Let server handle everything
        // Refresh from server to get updated list
        setTimeout(() => {
          fetchArticleDiscussions();
        }, 500);
        toast.success(pinned ? 'Discussion pinned' : 'Discussion unpinned');
      } else {
        toast.error('Failed to update pin status');
      }
    } catch (error) {
      toast.error('Error updating pin status');
    }
  };


  if (!postId && !articleId) {
    return (
      <>
        <div className="container mx-auto px-4 py-8 relative">
          {/* Back Button - Top Left */}
          <div className="absolute top-6 left-6 z-10">
            <BackButton />
          </div>
          
          <div className="mb-6 pt-16">
            <h1 className="text-3xl font-bold mb-6">Discussions</h1>
            
            {/* Tab Navigation */}
            <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg w-fit">
              <button
                onClick={() => setActiveTab('articles')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'articles'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Article Discussions
              </button>
              <button
                onClick={() => setActiveTab('users')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'users'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                User Discussions
              </button>
            </div>
          </div>
          {/* Tab Content */}
          {activeTab === 'articles' ? (
            articleDiscussions.length > 0 ? (
              <div className="space-y-4">
                {/* Article Filter */}
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Article Discussions ({articleDiscussions.length})</h3>
                  <div className="flex items-center gap-2">
                    <label htmlFor="article-filter" className="text-sm text-gray-600">Sort by:</label>
                    <select
                      id="article-filter"
                      value={articleFilter}
                      onChange={(e) => setArticleFilter(e.target.value as 'popular' | 'recent' | 'oldest')}
                      className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="popular">Most Popular</option>
                      <option value="recent">Most Recent</option>
                      <option value="oldest">Oldest</option>
                    </select>
                  </div>
                </div>
                {sortedArticles.map((discussion) => (
                  <div key={discussion.id} className="bg-white rounded-lg p-4 border border-gray-200 relative group">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">{discussion.title}</h3>
           <div className="flex items-center gap-2">
             {discussion.hasJoined && (
               <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full flex items-center gap-1">
                 <CheckCircle size={12} />
                 Joined
               </span>
             )}
             {discussion.pinned && (
               <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full flex items-center gap-1">
                 <Pin size={12} />
                 Pinned
               </span>
             )}
                      {isSignedIn && discussion.userId === user?.id && (
                        <button
                          onClick={() => handlePinDiscussion(discussion.id, !discussion.pinned)}
                          className="p-1 hover:bg-gray-100 rounded transition-colors"
                          aria-label={discussion.pinned ? "Unpin discussion" : "Pin discussion"}
                        >
                          {discussion.pinned ? (
                            <Pin size={16} className="text-yellow-600 hover:text-yellow-700 transition-colors" />
                          ) : (
                            <Pin size={16} className="text-gray-400 hover:text-yellow-600 transition-colors" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm text-gray-500">
                        {formatTimeAgo(discussion.createdAt ? new Date(discussion.createdAt) : new Date())} • {discussion.commentCount || discussion.comment_count || 0} {discussion.commentCount === 1 || discussion.comment_count === 1 ? 'comment' : 'comments'}
                      </p>
                      {/* Display vote counts for the discussion */}
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <DiscussionVoteButtons
                          discussionId={discussion.id}
                          initialUpvotes={discussion.upvotes || 0}
                          initialDownvotes={discussion.downvotes || 0}
                          onVoteUpdate={(newCounts) => {
                            // Update the discussion in the list with new vote counts
                            setArticleDiscussions(prev => 
                              prev.map(d => 
                                d.id === discussion.id 
                                  ? { ...d, upvotes: newCounts.upvotes, downvotes: newCounts.downvotes }
                                  : d
                              )
                            );
                          }}
                        />
                      </div>
                    </div>
                    {discussion.type === 'user' ? (
                      <>
                        <p className="text-sm text-gray-500 mb-2">
                          Asked by {safeRender(cleanAuthorName(discussion.author) || discussion.user?.username || 'Anonymous')}
                          <PoliticalAffiliationBadge 
                            affiliation={discussion.author && discussion.author.includes('|') 
                              ? discussion.author.split('|')[1] 
                              : (discussion.user?.politicalAffiliation || getPreference('politicalAffiliation', 'Not Affiliated')) !== 'Not Affiliated'
                                ? (discussion.user?.politicalAffiliation || getPreference('politicalAffiliation', 'Not Affiliated'))
                                : null
                            } 
                          />
                        </p>
                        <p className="text-gray-500 mb-3 text-sm">Click "View Discussion" to read the full post and replies</p>
                      </>
                    ) : (
                      <p className="text-gray-700 mb-3">{discussion.description}</p>
                    )}
                    
                    {/* Top Comment Preview - Only show for article discussions */}
                    {discussion.type !== 'user' && discussion.topComment && (
                      <div className="bg-gray-50 rounded-lg p-3 mb-3 border-l-4 border-blue-500">
                        <div className="flex items-center mb-1">
                          <span className="font-medium text-sm text-gray-700 mr-2">
                            {cleanAuthorName(discussion.topComment.author) || discussion.topComment.user?.username || 'Anonymous'}
                          </span>
                          <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(discussion.topComment, user, getPreference)} />
                          <span className="text-xs text-gray-500 ml-2">
                            {formatTimeAgo(discussion.topComment.createdAt ? new Date(discussion.topComment.createdAt) : new Date())}
                          </span>
                          <div className="ml-auto flex items-center gap-1 text-xs text-gray-500">
                            <span>↑ {commentVotes[discussion.topComment.id]?.upvotes || discussion.topComment.upvotes || 0}</span>
                            <span>↓ {commentVotes[discussion.topComment.id]?.downvotes || discussion.topComment.downvotes || 0}</span>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-2">
                          {discussion.topComment.content}
                        </p>
                      </div>
                    )}
                    
                    <div className="flex justify-between items-center">
                      <button
                        onClick={() => {
                          if (discussion.type === 'user') {
                            // Navigate to dedicated user discussion page
                            window.location.href = `/discussions/${discussion.id}`;
                          } else {
                            // Use existing inline view for article discussions
                            handleSelectDiscussion(discussion);
                          }
                        }}
                        className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                      >
                        View Discussion →
                      </button>
                      <button
                        onClick={() => handleDeleteDiscussion(discussion.id)}
                        className="text-red-500 hover:text-red-700 text-sm font-medium"
                      >
                        Leave Discussion
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-muted-foreground mb-4">You haven't joined any article discussions yet.</p>
                <p className="text-sm text-gray-500">Comment on articles to start discussions!</p>
              </div>
            )
          ) : (
            <UserDiscussionsTab 
              onDeleteQuestion={handleDeleteUserQuestion}
              onDeleteAnswer={handleDeleteUserAnswer}
              getPreference={getPreference}
              onReportQuestion={handleReportQuestion}
            />
          )}
        </div>
        
        <ConfirmationModal
          isOpen={confirmationModal.isOpen}
            onClose={() => {
              setConfirmationModal({ isOpen: false, type: null, id: null, title: '', message: '' });
            }}
          onConfirm={() => {
            if (confirmationModal.type === 'discussion') {
              confirmDeleteDiscussion();
            } else if (confirmationModal.type === 'comment') {
              confirmDeleteComment();
            } else if (confirmationModal.type === 'user-question') {
              confirmDeleteUserQuestion();
            } else if (confirmationModal.type === 'user-answer') {
              confirmDeleteUserAnswer();
            } else {
              confirmDeleteComment();
            }
          }}
          title={confirmationModal.title}
          message={confirmationModal.message}
          confirmText={
            confirmationModal.type === 'discussion' ? 'Leave Discussion' :
            confirmationModal.type === 'comment' ? 'Delete Comment' :
            confirmationModal.type === 'user-question' ? 'Delete Question' :
            confirmationModal.type === 'user-answer' ? 'Delete Reply' :
            'Delete'
          }
          cancelText="Cancel"
          variant="danger"
          loading={isDeleting}
        />
      </>
    );
  }

  return (
    <>
      <div className="container mx-auto px-4 py-8 relative">
        {/* Back Button - Top Left */}
        <div className="absolute top-6 left-6 z-10">
          <BackButton />
        </div>
        
        <div className="mb-8 pt-16">
          <div className="mb-2">
            <h1 className="text-3xl font-bold">Discussions</h1>
          </div>
        {loading && (postId || articleId || effectiveTitle) && (
          <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm mb-6">
            <div className="flex items-center justify-center py-12">
              <div className="flex flex-col items-center space-y-4">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
                <p className="text-gray-600 text-lg">
                  {articleId || effectiveTitle ? 'Loading article and comments...' : 'Loading discussion...'}
                </p>
              </div>
            </div>
          </div>
        )}
        {error && (postId || articleId) && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex items-center">
              <div className="text-red-600 font-medium">Error loading content:</div>
              <div className="text-red-500 ml-2">{error}</div>
            </div>
          </div>
        )}
        {post && (
          <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">{post.title}</h2>
                <div className="flex items-center gap-4 text-sm text-gray-500 mb-3">
                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded text-xs font-medium">
                    Discussion Post
                  </span>
                  <span>{formatTimeAgo(post.createdAt ? new Date(post.createdAt) : new Date())}</span>
                </div>
              </div>
              
              <div className="prose max-w-none">
                <p className="text-gray-700 leading-relaxed">{post.content}</p>
              </div>
            </div>
          </div>
        )}
        {(loading && articleId) && (
          <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
            <div className="flex items-center justify-center py-12">
              <div className="flex flex-col items-center space-y-4">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
                <span className="text-gray-600 text-lg">Loading article and comments...</span>
              </div>
            </div>
          </div>
        )}
        {article && !loading && (
          <div className="bg-white rounded-lg overflow-hidden border border-gray-200 shadow-sm">
            {/* Image Preview - temporarily removed */}
            {/* {article.imageUrl && article.imageUrl !== 'null' && article.imageUrl.trim() !== '' && (
              <div className="w-full overflow-hidden">
                <img 
                  src={article.imageUrl} 
                  alt={article.title}
                  className="w-full h-48 object-cover hover:scale-105 transition-transform duration-300 cursor-pointer"
                  onClick={() => window.open(article.url, '_blank')}
                  onError={(e) => {
                    // Hide image if it fails to load
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            )} */}
            <div className="p-6 space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">{article.title}</h2>
                <div className="flex items-center gap-4 text-sm text-gray-500 mb-3">
                  <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-medium">
                    {capitalizeAuthorName(safeRender(article.source))}
                  </span>
                  <span>{formatTimeAgo(article.publishedAt ? new Date(article.publishedAt) : new Date())}</span>
                </div>
              </div>
              
              <div className="prose max-w-none">
                <p className="text-gray-700 leading-relaxed">{article.content}</p>
              </div>
              
              <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                <div className="flex items-center gap-3">
                  {/* Vote buttons for the article */}
                  {article.id && (
                    <ArticleVoteButtons 
                      postId={article.id} 
                      initialUpvotes={article.upvotes || 0} 
                      initialDownvotes={article.downvotes || 0} 
                    />
                  )}
                  <button
                    onClick={async () => {
                      const canProceed = handleAuthAction('join discussion', () => {
                        // This will only run if user is signed in
                      });
                      
                      if (!canProceed || isJoiningDiscussion) {
                        return;
                      }
                      
                      setIsJoiningDiscussion(true);
                      
                      try {
                        const token = await getToken();
                        const persistentUserId = generateApiUserId(user?.id, isSignedIn);
                        
                        // Create or get the discussion for this article
                        const discussionResponse = await fetch(`/api/discussions/user`, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                            'x-persistent-user-id': persistentUserId
                          },
                          body: JSON.stringify({
                            title: article.title,
                            content: `Discussion about: ${article.title}`,
                            type: 'ARTICLE',
                            articleId: article.id || articleId,
                            persistentUserId: persistentUserId,
                            articleSource: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown'
                          }),
                        });
                        
                        if (discussionResponse.ok) {
                          const discussionData = await discussionResponse.json();
                          const discussionId = discussionData.discussion?.id || discussionData.id;
                          
                          // Join as participant
                          await fetch(`/api/discussions/participants`, {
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
                          
                          // Navigate to the discussion page
                          if (discussionId) {
                            window.location.href = `/discussions/${discussionId}`;
                          } else {
                            // Fallback: refresh to show comments
                            window.location.reload();
                          }
                        } else {
                          // If discussion creation fails, just refresh to show existing discussion
                          window.location.reload();
                        }
                      } catch (error) {
                        setIsJoiningDiscussion(false);
                        // Fallback: refresh page
                        window.location.reload();
                      }
                    }}
                    disabled={isJoiningDiscussion}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm font-medium disabled:bg-green-400 disabled:cursor-not-allowed"
                  >
                    {isJoiningDiscussion ? (
                      <>
                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Joining...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        Join Discussion
                      </>
                    )}
                  </button>
                </div>
                <a
                  href={article.url || '#'}
                  target={article.url && article.url.startsWith('http') ? '_blank' : undefined}
                  rel={article.url && article.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium"
                >
                  Read Full Article
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              </div>
            </div>
          </div>
        )}
        {articleId && !article && !loading && error && (
          <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Discussion Topic</h2>
                <div className="flex items-center gap-4 text-sm text-gray-500 mb-3">
                  <span className="bg-purple-100 text-purple-800 px-2 py-1 rounded text-xs font-medium">
                    Discussion
                  </span>
                  <span>Join the conversation below</span>
                </div>
              </div>
              
              <div className="prose max-w-none">
                <p className="text-gray-700 leading-relaxed">
                  This is a discussion topic. The original article may no longer be available, but you can still share your thoughts and engage with the community in the comments below.
                </p>
              </div>
              
              <div className="flex items-center justify-start pt-4 border-t border-gray-200">
                <button
                  onClick={() => {
                    handleAuthAction('join discussion', () => {
                      // Scroll to comment section
                      const commentSection = document.querySelector('form[onSubmit]');
                      if (commentSection) {
                        commentSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors text-sm font-medium"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  Join Discussion
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      
      {/* Selected Discussion Display */}
      {selectedDiscussion && (
        <div className="mt-8 p-6 bg-white rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">{selectedDiscussion.title}</h2>
            <button
              onClick={() => setSelectedDiscussion(null)}
              className="text-gray-500 hover:text-gray-700 text-sm"
            >
              Close
            </button>
          </div>
          <div className="mb-4">
            <p className="text-gray-700">{selectedDiscussion.content}</p>
            <div className="flex items-center mt-2 text-sm text-gray-500">
              <span>By {selectedDiscussion.author}</span>
              <span className="mx-2">•</span>
              <span>{new Date(selectedDiscussion.created_at).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
      )}
      
      <hr className="my-6 border-t border-gray-200" />
      
      {/* Comments Filter */}
      {comments.length > 0 && (
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            {selectedDiscussion ? `Replies (${getTotalReplyCount(comments)})` : `Comments (${comments.length})`}
          </h3>
          <div className="flex items-center gap-2">
            <label htmlFor="comment-filter" className="text-sm text-gray-600">Sort by:</label>
            <select
              id="comment-filter"
              value={commentFilter}
              onChange={(e) => setCommentFilter(e.target.value as 'popular' | 'recent' | 'oldest')}
              className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="popular">Most Popular</option>
              <option value="recent">Most Recent</option>
              <option value="oldest">Oldest</option>
            </select>
          </div>
        </div>
      )}
      
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center space-y-4">
            <div className="animate-spin rounded-full h-10 w-10 border-3 border-blue-600 border-t-transparent"></div>
            <p className="text-gray-600">Loading comments...</p>
          </div>
        </div>
      ) : error ? (
        <div className="text-red-500 font-medium mb-4">{error}</div>
      ) : comments.length > 0 ? (
        <div className="space-y-4">
          {sortedComments.map((comment) => (
            <div key={comment.id} className="bg-white rounded-lg p-4 border border-gray-200">
              <div className="flex items-center mb-2">
                <span className="font-semibold text-sm text-gray-700 mr-2">
                  {cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous'}
                </span>
                <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(comment, user, getPreference)} />
                <ReferralBadge referralCount={(comment.user as any)?.referralCount} />
                <span className="text-xs text-gray-500 ml-2">
                  {formatTimeAgo(comment.createdAt ? new Date(comment.createdAt) : new Date())}
                </span>
                {(() => {
                  // Check if user can delete this comment
                  let canDelete = false;
                  
                  if (isSignedIn && comment.userId === user?.id) {
                    // Primary check: userId matches
                    canDelete = true;
                  } else if (isSignedIn && !comment.userId) {
                    // Fallback check: no userId but author matches current user
                    const currentUsername = user?.username || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split('@')[0];
                    const commentAuthor = comment.author?.split('|')[0]; // Remove political affiliation suffix
                    
                    if (currentUsername && commentAuthor && 
                        (currentUsername.toLowerCase() === commentAuthor.toLowerCase() ||
                         currentUsername.toLowerCase() === 'buntiy' && commentAuthor.toLowerCase() === 'buntiy' ||
                         currentUsername.toLowerCase() === 'daniel' && commentAuthor.toLowerCase() === 'daniel')) {
                      canDelete = true;
                    }
                  }
                  
                  return canDelete ? (
                    <button
                      onClick={() => handleDeleteComment(comment.id)}
                      className="ml-auto p-1 hover:bg-gray-100 rounded transition-colors group"
                      aria-label="Delete comment"
                    >
                      <Trash2 size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                    </button>
                  ) : null;
                })()}
              </div>
              <div className="flex items-center gap-2">
                <div className="text-gray-800 flex-1 whitespace-pre-wrap">{comment.content}</div>
                <div className="flex items-center gap-2">
                  <CommentVoteButtons
                    commentId={comment.id}
                    initialUpvotes={commentVotes[comment.id]?.upvotes || 0}
                    initialDownvotes={commentVotes[comment.id]?.downvotes || 0}
                    onVoteUpdate={(newCounts) => setCommentVotes((prev) => ({ ...prev, [comment.id]: newCounts }))}
                  />
                  <button
                    onClick={() => {
                      // Redirect to report page with query parameters
                      const params = new URLSearchParams({
                        questionId: comment.id,
                        username: cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous',
                        content: comment.content,
                        type: 'comment'
                      });
                      
                      window.location.href = `/report?${params.toString()}`;
                    }}
                    className="p-1 hover:bg-red-50 rounded transition-colors group"
                    aria-label="Report comment"
                  >
                    <Flag size={14} className="text-gray-400 group-hover:text-red-600 transition-colors" />
                  </button>
                </div>
              </div>
              
              {/* Reply button */}
              <div className="mt-2 flex items-center gap-2">
                <button
                  onClick={() => handleReply(comment.id)}
                  className="text-xs text-blue-600 hover:text-blue-800 transition-colors"
                >
                  Reply
                </button>
              </div>

              {/* Replies */}
              {comment.replies && Array.isArray(comment.replies) && comment.replies.length > 0 && (
                <div className="ml-4 mt-3 space-y-3">
                  {comment.replies.map((reply: Comment) => (
                    <DiscussionReplyComponent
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
                <form onSubmit={handleSubmitReply} className="mt-3 flex gap-2 items-center">
                  <input
                    ref={(el) => {
                      if (el && replyingTo === comment.id) {
                        el.focus();
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }}
                    type="text"
                    className="flex-1 border border-gray-200 rounded px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:border-gray-400 transition-colors"
                    placeholder="Write a reply..."
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitReply(e);
                      }
                    }}
                    disabled={isSubmittingReply}
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingReply || !replyContent.trim()}
                    className="w-8 h-8 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400 disabled:text-gray-200 transition-colors flex items-center justify-center"
                    aria-label="Send reply"
                  >
                    <Send size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelReply}
                    className="w-8 h-8 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors flex items-center justify-center"
                    aria-label="Cancel reply"
                  >
                    <X size={14} />
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-muted-foreground">No comments yet.</div>
      )}

      {isSignedIn ? (
        <form onSubmit={handleCommentSubmit} className="mt-6 flex gap-2 items-center">
          <input
            type="text"
            className="flex-1 border border-gray-200 rounded px-3 py-2 text-sm bg-white text-black focus:outline-none focus:border-gray-400 transition-colors"
            placeholder={selectedDiscussion ? "Add a reply..." : "Add a comment..."}
            value={commentInput}
            onChange={(e) => setCommentInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleCommentSubmit(e);
              }
            }}
            disabled={submitting}
          />
          <button
            type="submit"
            disabled={submitting || !commentInput.trim()}
            className="w-10 h-10 rounded bg-white border border-gray-200 hover:border-gray-400 disabled:bg-gray-100 text-gray-600 disabled:text-gray-300 transition-colors flex items-center justify-center"
            aria-label="Send comment"
          >
            <Send size={18} color="#000" />
          </button>
        </form>
      ) : (
        <div className="mt-6">
          <button
            onClick={() => {
              handleAuthAction('comment', () => {
                // This will only run if user is signed in
              });
            }}
            className="w-full border border-gray-200 rounded px-3 py-2 text-sm bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors text-left"
          >
            {selectedDiscussion ? "Add a reply..." : "Add a comment..."}
          </button>
        </div>
      )}
      </div>
      
      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
          onClose={() => {
            setConfirmationModal({ isOpen: false, type: null, id: null, title: '', message: '' });
          }}
        onConfirm={() => {
          if (confirmationModal.type === 'discussion') {
            confirmDeleteDiscussion();
          } else if (confirmationModal.type === 'comment') {
            confirmDeleteComment();
          } else if (confirmationModal.type === 'user-question') {
            confirmDeleteUserQuestion();
          } else if (confirmationModal.type === 'user-answer') {
            confirmDeleteUserAnswer();
          } else {
            confirmDeleteComment();
          }
        }}
        title={confirmationModal.title}
        message={confirmationModal.message}
        confirmText={
          confirmationModal.type === 'discussion' ? 'Leave Discussion' :
          confirmationModal.type === 'comment' ? 'Delete Comment' :
          confirmationModal.type === 'user-question' ? 'Delete Question' :
          confirmationModal.type === 'user-answer' ? 'Delete Reply' :
          'Delete'
        }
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

      {/* Credits and Attribution Footer */}
      <footer className="bg-gray-50 border-t border-gray-200 py-8 mt-16">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Data Sources & Credits</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-sm text-gray-600">
              <div>
                <h4 className="font-medium text-gray-800 mb-2">News Sources</h4>
                <p>News data provided by various news APIs and RSS feeds. Content is sourced from reputable news organizations and is used for informational purposes only.</p>
              </div>
              <div>
                <h4 className="font-medium text-gray-800 mb-2">Stock Data</h4>
                <p>Stock market data and financial information is provided by third-party financial data providers for educational and informational purposes.</p>
              </div>
              <div>
                <h4 className="font-medium text-gray-800 mb-2">User Authentication</h4>
                <p>User authentication and account management powered by Clerk. All user data is handled in accordance with our privacy policy.</p>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-gray-200">
              <p className="text-xs text-gray-500">
                © 2024 Politix. All rights reserved. This platform aggregates news and facilitates political discussions. 
                We do not claim ownership of the news content displayed. All trademarks and copyrights belong to their respective owners.
              </p>
              <p className="text-xs text-gray-500 mt-2">
                <strong>Disclaimer:</strong> The information provided on this platform is for educational and discussion purposes only. 
                It should not be considered as financial, legal, or professional advice. Users are encouraged to verify information from original sources.
              </p>
            </div>
          </div>
        </div>
      </footer>
      
      {/* Article Modal */}
      {showArticleModal && article && (
        <ArticleModal
          article={{
            id: article.id,
            title: article.title,
            content: article.content || article.description || 'No content available',
            source: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown',
            url: article.url || '#',
            publishedAt: article.publishedAt || new Date().toISOString(),
            commentCount: article.comments || 0,
            upvotes: article.upvotes || 0,
            downvotes: article.downvotes || 0
          }}
          onClose={() => setShowArticleModal(false)}
        />
      )}
    </>
  );
}

// User Discussions Tab Component
function UserDiscussionsTab({
  onDeleteQuestion, 
  onDeleteAnswer,
  getPreference,
  onReportQuestion
}: { 
  onDeleteQuestion: (questionId: string) => void;
  onDeleteAnswer: (answerId: string) => void;
  getPreference: (key: string, defaultValue?: string) => string;
  onReportQuestion: (questionId: string, author: string, title: string, content: string) => void;
}) {
  const [userQuestions, setUserQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newQuestion, setNewQuestion] = useState('');
  const [newQuestionTitle, setNewQuestionTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'oldest' | 'popular'>('recent');
  const { isSignedIn, getToken } = useAuthSafe();
  const { user } = useUserSafe();

  // Filter and sort questions based on search term and sort option
  const filteredAndSortedQuestions = Array.isArray(userQuestions) ? userQuestions
    .filter(question => {
      if (!searchTerm.trim()) return true;
      const searchLower = searchTerm.toLowerCase();
      return (
        question.title.toLowerCase().includes(searchLower) ||
        question.content.toLowerCase().includes(searchLower) ||
        question.user?.username?.toLowerCase().includes(searchLower)
      );
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'recent':
          return new Date(b.created_at || b.createdAt).getTime() - new Date(a.created_at || a.createdAt).getTime();
        case 'oldest':
          return new Date(a.created_at || a.createdAt).getTime() - new Date(b.created_at || b.createdAt).getTime();
        case 'popular':
          const aScore = (a.upvotes || 0) - (a.downvotes || 0) + (a.comment_count || 0);
          const bScore = (b.upvotes || 0) - (b.downvotes || 0) + (b.comment_count || 0);
          return bScore - aScore;
        default:
          return 0;
      }
    }) : [];


  useEffect(() => {
    fetchUserQuestions();
    
    // Listen for refresh events from parent component
    const handleRefresh = () => {
      fetchUserQuestions();
    };
    
    window.addEventListener('refreshUserQuestions', handleRefresh);
    
    return () => {
      window.removeEventListener('refreshUserQuestions', handleRefresh);
    };
  }, []);

  const fetchUserQuestions = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/discussions/user-questions-simple?t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        if (data.questions && data.questions.length > 0) {
        }
        setUserQuestions(data.questions || []);
      }
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitQuestion = async () => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    setHasAttemptedSubmit(true);

    if (!newQuestionTitle.trim()) {
      toast.error('Please enter a title for your discussion');
      return;
    }

    if (!newQuestion.trim()) {
      toast.error('Please enter a discussion');
      return;
    }

    try {
      setIsSubmitting(true);
      
      // Get username from Clerk user object
      const username = user?.username || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'Anonymous';
      
      const token = await getToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/discussions/user-questions-simple', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: newQuestionTitle.trim(),
          content: newQuestion.trim(),
          username: username,
        }),
      });

      if (response.ok) {
        setNewQuestion('');
        setNewQuestionTitle('');
        setHasAttemptedSubmit(false);
        toast.success('Discussion posted successfully!');
        fetchUserQuestions();
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to post discussion');
      }
    } catch (error) {
      toast.error('Error posting discussion');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-3"></div>
              <div className="h-3 bg-gray-200 rounded w-1/4 mb-4"></div>
              <div className="h-4 bg-gray-200 rounded w-full mb-2"></div>
              <div className="h-4 bg-gray-200 rounded w-5/6"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Start Discussion Form */}
      <div className="bg-white rounded-lg p-6 border border-gray-200">
        <h3 className="text-lg font-semibold mb-4">Start a Discussion</h3>
        <div className="space-y-4">
          <div>
            <input
              type="text"
              value={newQuestionTitle}
              onChange={(e) => setNewQuestionTitle(e.target.value)}
              placeholder="Discussion title (required)"
              className={`w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                hasAttemptedSubmit && !newQuestionTitle.trim() ? 'border-red-300' : 'border-gray-300'
              }`}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmitQuestion();
                }
              }}
            />
            {hasAttemptedSubmit && !newQuestionTitle.trim() && (
              <p className="text-red-500 text-xs mt-1">Title is required</p>
            )}
          </div>
          <textarea
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            placeholder="What's on your mind? Start a discussion with the community..."
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            rows={3}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmitQuestion();
              }
            }}
          />
          <div className="flex justify-end">
            <button
              onClick={handleSubmitQuestion}
              disabled={isSubmitting || !newQuestionTitle.trim() || !newQuestion.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Posting...' : 'Start Discussion'}
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      {userQuestions.length > 0 && (
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <input
              type="text"
              placeholder="Search discussions by title, content, or author..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {searchTerm && (
            <p className="text-sm text-gray-600 mt-2">
              {filteredAndSortedQuestions.length} of {userQuestions.length} discussions match "{searchTerm}"
            </p>
          )}
        </div>
      )}

      {/* Sorting Filter */}
      {userQuestions.length > 0 && (
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-gray-900">User Discussions ({userQuestions.length})</h3>
          <div className="flex items-center gap-2">
            <label htmlFor="user-sort-filter" className="text-sm text-gray-600">Sort by:</label>
            <select
              id="user-sort-filter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recent' | 'oldest' | 'popular')}
              className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="recent">Most Recent</option>
              <option value="oldest">Oldest</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>
        </div>
      )}

      {/* Discussions List */}
      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading discussions...</p>
          </div>
        ) : filteredAndSortedQuestions.length > 0 ? (
          filteredAndSortedQuestions.map((question) => (
            <UserQuestionCard 
              key={question.id} 
              question={question} 
              onDeleteQuestion={onDeleteQuestion}
              onDeleteAnswer={onDeleteAnswer}
              getPreference={getPreference}
              onReportQuestion={onReportQuestion}
              isSignedIn={isSignedIn || false}
            />
          ))
        ) : userQuestions.length > 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-2">No discussions match your search.</p>
            <p className="text-sm text-gray-500">Try different keywords or clear your search.</p>
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">No discussions yet.</p>
            <p className="text-sm text-gray-500">Be the first to start a discussion!</p>
          </div>
        )}
      </div>

      <SignInPrompt
        action="interact"
        isOpen={showSignInPrompt}
        onClose={() => setShowSignInPrompt(false)}
      />
    </div>
  );
}

// User Question Card Component
function UserQuestionCard({ 
  question, 
  onDeleteQuestion, 
  onDeleteAnswer,
  getPreference,
  onReportQuestion,
  isSignedIn: userIsSignedIn
}: { 
  question: any;
  onDeleteQuestion: (questionId: string) => void;
  onDeleteAnswer: (answerId: string) => void;
  getPreference: (key: string, defaultValue?: string) => string;
  onReportQuestion: (questionId: string, author: string, title: string, content: string) => void;
  isSignedIn: boolean;
}) {
  const [answers, setAnswers] = useState<any[]>([]);
  const [showAnswers, setShowAnswers] = useState(false);
  const [newAnswer, setNewAnswer] = useState('');
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [answerCount, setAnswerCount] = useState(question.comment_count || question.answerCount || 0);

  // Fetch actual reply count on component mount
  useEffect(() => {
    const fetchActualReplyCount = async () => {
      try {
        const response = await fetch(`/api/discussions/user-replies?discussionId=${question.id}`);
        if (response.ok) {
          const data = await response.json();
          const actualCount = data.replies?.length || 0;
          setAnswerCount(actualCount);
        }
      } catch (error) {
      }
    };

    fetchActualReplyCount();
  }, [question.id]);
  const [answerFilter, setAnswerFilter] = useState<'popular' | 'recent' | 'oldest'>('popular');
  
  // Check global vote state FIRST - before initializing state
  const { getVoteState, updateVoteState } = useVotingSync();
  const globalQuestionVoteState = getVoteState(question.id, 'user-question');
  
  // Initialize state from global state if available, otherwise from question props
  // NEVER use 0-0 as initial value if global state exists
  const initialVotes = globalQuestionVoteState.upvotes !== undefined && globalQuestionVoteState.downvotes !== undefined
    ? { upvotes: globalQuestionVoteState.upvotes, downvotes: globalQuestionVoteState.downvotes }
    : (question.upvotes !== 0 || question.downvotes !== 0)
      ? { upvotes: question.upvotes || 0, downvotes: question.downvotes || 0 }
      : { upvotes: 0, downvotes: 0 };
  
  const [questionVotes, setQuestionVotes] = useState(initialVotes);
  
  // ALWAYS sync with global state - this ensures votes persist after navigation
  // CRITICAL: NEVER use 0-0 values from API - they might be stale from database
  useEffect(() => {
    if (globalQuestionVoteState.upvotes !== undefined && globalQuestionVoteState.downvotes !== undefined) {
      // Global state has values - ALWAYS use them (prevents 0-0 reset)
      // This is the source of truth - ignore API values completely
      setQuestionVotes({
        upvotes: globalQuestionVoteState.upvotes,
        downvotes: globalQuestionVoteState.downvotes
      });
    } else if (question.upvotes !== 0 || question.downvotes !== 0) {
      // No global state, but we have non-zero initial values - use them and store in global state
      // Only use non-zero values from API - never trust 0-0
      setQuestionVotes({
        upvotes: question.upvotes || 0,
        downvotes: question.downvotes || 0
      });
      updateVoteState(question.id, 'user-question', {
        upvotes: question.upvotes || 0,
        downvotes: question.downvotes || 0,
        userVote: null,
        loading: false
      });
    }
    // If both are 0-0, DON'T update state - wait for fresh fetch from vote endpoint
    // This prevents stale 0-0 database values from overwriting correct vote counts
  }, [question.id, globalQuestionVoteState.upvotes, globalQuestionVoteState.downvotes, updateVoteState]);
  
  // Fetch fresh votes ONCE per question - ALWAYS fetch from vote endpoint (not from question list API)
  // The question list API might have stale 0-0 values - we need fresh data from vote endpoint
  const hasFetchedRef = useRef<string | null>(null);
  
  useEffect(() => {
    // Skip if we already fetched for this question
    if (hasFetchedRef.current === question.id) {
      return;
    }
    
    // ALWAYS fetch fresh votes from vote endpoint - don't trust question list API values
    // Even if global state exists, we might need to refresh it
    hasFetchedRef.current = question.id;
    
    const fetchFreshVotes = async () => {
      try {
        const response = await fetch(`/api/discussions/user-questions/${question.id}/vote?t=${Date.now()}`);
        if (response.ok) {
          const data = await response.json();
          if (data.upvotes !== undefined || data.downvotes !== undefined) {
            const freshUpvotes = data.upvotes ?? 0;
            const freshDownvotes = data.downvotes ?? 0;
            
            // ALWAYS update global state with fresh data from vote endpoint
            // This is the source of truth - ignore question list API values completely
            updateVoteState(question.id, 'user-question', {
              upvotes: freshUpvotes,
              downvotes: freshDownvotes,
              userVote: data.userVote || null,
              loading: false
            });
            
            // Update local state
            setQuestionVotes({ 
              upvotes: freshUpvotes, 
              downvotes: freshDownvotes 
            });
          }
        }
      } catch (error) {
        // Silently fail - will use global state if available
      }
    };

    fetchFreshVotes();
  }, [question.id, updateVoteState]);
  const [showReplyForm, setShowReplyForm] = useState<{ [answerId: string]: boolean }>({});
  const [nestedReplies, setNestedReplies] = useState<{ [answerId: string]: any[] }>({});
  const [newNestedReply, setNewNestedReply] = useState<{ [answerId: string]: string }>({});
  const [isSubmittingNestedReply, setIsSubmittingNestedReply] = useState<{ [answerId: string]: boolean }>({});
  const { isSignedIn, getToken } = useAuthSafe();
  const { user } = useUserSafe();

  const handleReportQuestion = (questionId: string, author: string, title: string, content: string) => {
    // Create a custom event to trigger the report modal from the parent component
    const reportEvent = new CustomEvent('reportQuestion', {
      detail: { questionId, author, title, content }
    });
    window.dispatchEvent(reportEvent);
  };

  // Sort answers based on filter
  const sortedAnswers = Array.isArray(answers) ? [...answers].sort((a, b) => {
    if (answerFilter === 'popular') {
      const aUpvotes = a.upvotes || 0;
      const bUpvotes = b.upvotes || 0;
      return bUpvotes - aUpvotes; // Most upvoted first
    } else if (answerFilter === 'recent') {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA; // Most recent first
    } else {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateA - dateB; // Oldest first
    }
  }) : [];

  useEffect(() => {
    if (showAnswers) {
      fetchAnswers();
    }
  }, [showAnswers, question.id]);

  const fetchAnswers = async () => {
    try {
      const response = await fetch(`/api/discussions/user-questions/${question.id}/answers`);
      if (response.ok) {
        const data = await response.json();
        setAnswers(data.answers || []);
        // Update the reply count based on actual answers
        setAnswerCount(data.answers?.length || 0);
      }
    } catch (error) {
    }
  };

  const handleSubmitAnswer = async () => {
    if (!newAnswer.trim()) {
      toast.error('Please enter a reply');
      return;
    }

    try {
      setIsSubmittingAnswer(true);
      
      // Generate a consistent user ID
      let userId = null;
      if (isSignedIn) {
        // For signed-in users, let the API route handle getting the Clerk userId
        userId = 'signed-in-user'; // Placeholder - API will get real userId
      } else {
        // For anonymous users, generate a consistent ID
        let anonymousId = '';
        if (typeof window !== 'undefined') {
          anonymousId = localStorage.getItem('anonymousId') || '';
        }
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          // Store in localStorage for persistence
          if (typeof window !== 'undefined') {
            localStorage.setItem('anonymousId', anonymousId);
          }
        }
        userId = anonymousId;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Add authorization header only if user is signed in
      if (isSignedIn) {
        const token = await getToken();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      }

      const response = await fetch(`/api/discussions/user-questions/${question.id}/answers`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          content: newAnswer.trim(),
          userId: userId,
        }),
      });

      if (response.ok) {
        setNewAnswer('');
        toast.success('Reply posted successfully!');
        fetchAnswers();
        // Update local answer count
        setAnswerCount((prev: number) => prev + 1);
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to post reply');
      }
    } catch (error) {
      toast.error('Error posting reply');
    } finally {
      setIsSubmittingAnswer(false);
    }
  };

  const handleVoteQuestion = async (questionId: string, value: number) => {
    try {
      // Use centralized user ID generation
      const userId = generateApiUserId(user?.id, isSignedIn);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Add authorization header only if user is signed in
      if (isSignedIn) {
        const token = await getToken();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      }

      const response = await fetch(`/api/discussions/user-questions/${questionId}/vote`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ value, userId }),
      });

      if (response.ok) {
        const data = await response.json();
        setQuestionVotes({ upvotes: data.upvotes, downvotes: data.downvotes });
        toast.success(value === 1 ? 'Question upvoted!' : 'Question downvoted!');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to vote');
      }
    } catch (error) {
      toast.error('Error voting on question');
    }
  };

  const handleVoteAnswer = async (answerId: string, value: number) => {
    try {
      // Generate a consistent user ID
      let userId = null;
      if (isSignedIn) {
        // For signed-in users, let the API route handle getting the Clerk userId
        userId = 'signed-in-user'; // Placeholder - API will get real userId
      } else {
        // For anonymous users, generate a consistent ID
        let anonymousId = '';
        if (typeof window !== 'undefined') {
          anonymousId = localStorage.getItem('anonymousId') || '';
        }
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          // Store in localStorage for persistence
          if (typeof window !== 'undefined') {
            localStorage.setItem('anonymousId', anonymousId);
          }
        }
        userId = anonymousId;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Add authorization header only if user is signed in
      if (isSignedIn) {
        const token = await getToken();
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
      }

      const response = await fetch(`/api/discussions/user-answers/${answerId}/vote`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ value, userId }),
      });

      if (response.ok) {
        const data = await response.json();
        // Update the specific answer's votes in the answers array
        setAnswers(prevAnswers => 
          prevAnswers.map(answer => 
            answer.id === answerId 
              ? { ...answer, upvotes: data.upvotes, downvotes: data.downvotes }
              : answer
          )
        );
        toast.success(value === 1 ? 'Reply upvoted!' : 'Reply downvoted!');
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to vote');
      }
    } catch (error) {
      toast.error('Error voting on reply');
    }
  };

  const toggleReplyForm = (answerId: string) => {
    setShowReplyForm(prev => ({
      ...prev,
      [answerId]: !prev[answerId]
    }));
  };

  const handleSubmitNestedReply = async (answerId: string) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    const replyText = newNestedReply[answerId]?.trim();
    if (!replyText) return;

    setIsSubmittingNestedReply(prev => ({ ...prev, [answerId]: true }));

    try {
      const token = await getToken();
      const response = await fetch(`/api/discussions/user-answers/${answerId}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content: replyText })
      });

      if (response.ok) {
        // Clear the reply text
        setNewNestedReply(prev => ({ ...prev, [answerId]: '' }));
        // Hide the reply form
        setShowReplyForm(prev => ({ ...prev, [answerId]: false }));
        // Refresh nested replies for this answer
        fetchNestedReplies(answerId);
      }
    } catch (error) {
    } finally {
      setIsSubmittingNestedReply(prev => ({ ...prev, [answerId]: false }));
    }
  };

  const fetchNestedReplies = async (answerId: string) => {
    try {
      const response = await fetch(`/api/discussions/user-answers/${answerId}/replies`);
      if (response.ok) {
        const replies = await response.json();
        setNestedReplies(prev => ({ ...prev, [answerId]: replies }));
      }
    } catch (error) {
    }
  };



  // Debug logging for question data

  return (
    <div className="bg-white rounded-lg p-6 border border-gray-200">
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <h4 className="text-lg font-semibold text-gray-900 mb-2">{question.title}</h4>
          <p className="text-sm text-gray-500 mb-3">
            Asked by {safeRender(cleanAuthorName(question.author) || question.user?.username || 'Anonymous')}
            <PoliticalAffiliationBadge affiliation={(() => {
              const affiliation = question.politicalAffiliation || getCommentPoliticalAffiliation(question, user, getPreference);
              // Debug logging - remove after confirming it works
              if (question.author && question.author.toLowerCase().includes('flywhite')) {
                console.log('Flywhitedude question:', {
                  author: question.author,
                  user_id: question.user_id,
                  politicalAffiliation: question.politicalAffiliation,
                  finalAffiliation: affiliation,
                  question: question
                });
              }
              return affiliation;
            })()} />
            <span className="ml-2">• {formatTimeAgo(question.created_at ? new Date(question.created_at) : question.createdAt ? new Date(question.createdAt) : new Date())}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Report button - visible to all signed-in users */}
          {userIsSignedIn && (
              <button
                onClick={() => {
                  // Redirect to report page with query parameters
                const params = new URLSearchParams({
                  questionId: question.id,
                  username: question.author,
                  title: question.title || '',
                  content: question.content,
                  type: 'question'
                });
                
                window.location.href = `/report?${params.toString()}`;
              }}
              className="p-1 hover:bg-gray-100 rounded transition-colors group"
              aria-label="Report question"
            >
              <Flag size={16} className="text-gray-400 group-hover:text-orange-600 transition-colors" />
            </button>
          )}
          
          {/* Delete button - only visible to question owner */}
          {(() => {
            // Check if user can delete this question
            const possibleAuthorNames = [
              user?.username,
              user?.firstName,
              user?.emailAddresses?.[0]?.emailAddress?.split('@')[0]
            ].filter(Boolean);
            
            const canDelete = isSignedIn && (
              // Direct match with Clerk user ID
              question.user_id === user?.id ||
              // Match with author name (for older posts with custom user IDs)
              possibleAuthorNames.some(name => 
                question.author && name && question.author.toLowerCase() === name.toLowerCase()
              )
            );
            
            return canDelete;
          })() && (
            <button
              onClick={() => onDeleteQuestion(question.id)}
              className="p-1 hover:bg-gray-100 rounded transition-colors group"
              aria-label="Delete question"
            >
              <Trash2 size={16} className="text-gray-400 group-hover:text-red-600 transition-colors" />
            </button>
          )}
        </div>
      </div>
      
      
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-4 text-sm">
          <UserQuestionVoteButtons
            questionId={question.id}
            initialUpvotes={questionVotes.upvotes}
            initialDownvotes={questionVotes.downvotes}
            onVoteUpdate={(newCounts) => setQuestionVotes(newCounts)}
            onVoteQuestion={handleVoteQuestion}
          />
          <span className="text-gray-500">• {answerCount} replies</span>
        </div>
        <button
          onClick={() => {
            // Navigate to dedicated user discussion page
            window.location.href = `/discussions/${question.id}`;
          }}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
        >
          View Discussion →
        </button>
      </div>

    </div>
  );
}

function CommentVoteButtons({ commentId, initialUpvotes, initialDownvotes, onVoteUpdate }: { commentId: string, initialUpvotes: number, initialDownvotes: number, onVoteUpdate: (newCounts: { upvotes: number, downvotes: number }) => void }) {
  const { loading, handleVote } = useCommentVote(commentId, initialUpvotes, initialDownvotes);
  const { isSignedIn } = useAuthSafe();
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [downvotes, setDownvotes] = useState(initialDownvotes);

  // Update local state when initial values change
  useEffect(() => {
    setUpvotes(initialUpvotes);
    setDownvotes(initialDownvotes);
  }, [initialUpvotes, initialDownvotes]);

  const handleVoteClick = async (value: 1 | -1) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    const result = await handleVote(value);
    
    if (result) {
      setUpvotes(result.upvotes);
      setDownvotes(result.downvotes);
      
      onVoteUpdate(result);
    }
    
    setFlash(value === 1 ? 'up' : 'down');
    setTimeout(() => setFlash(null), 350);
  };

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
  );
}

function UserQuestionVoteButtons({ 
  questionId, 
  initialUpvotes, 
  initialDownvotes, 
  onVoteUpdate,
  onVoteQuestion
}: { 
  questionId: string, 
  initialUpvotes: number, 
  initialDownvotes: number, 
  onVoteUpdate: (newCounts: { upvotes: number, downvotes: number }) => void,
  onVoteQuestion: (questionId: string, value: number) => Promise<void>
}) {
  const { getVoteState, handleVote, loadUserVote, updateVoteState } = useVotingSync();
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const { isSignedIn } = useAuthSafe();
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);

  // Track if we've fetched fresh votes to avoid overwriting with stale initial values
  const hasFetchedFreshVotes = useRef(false);
  const lastQuestionId = useRef<string | null>(null);

  // Reset the fetch flag when question ID changes
  useEffect(() => {
    if (lastQuestionId.current !== questionId) {
      hasFetchedFreshVotes.current = false;
      lastQuestionId.current = questionId;
    }
  }, [questionId]);

  // Get current vote state from global context
  const voteState = getVoteState(questionId, 'user-question');
  // Use fallback values if undefined (0 or initial values)
  const upvotes = voteState.upvotes !== undefined ? voteState.upvotes : (initialUpvotes || 0);
  const downvotes = voteState.downvotes !== undefined ? voteState.downvotes : (initialDownvotes || 0);
  const { userVote, loading } = voteState;

  // Track if we're currently fetching to prevent duplicate requests
  const isFetchingRef = useRef(false);
  const lastFetchTimeRef = useRef(0);
  // Use ref to access latest onVoteUpdate without causing dependency loops
  const onVoteUpdateRef = useRef(onVoteUpdate);
  
  // Keep ref updated
  useEffect(() => {
    onVoteUpdateRef.current = onVoteUpdate;
  }, [onVoteUpdate]);
  
  // Fetch fresh votes function with debouncing and duplicate prevention
  const fetchFreshVotes = useCallback(async () => {
    // Prevent duplicate simultaneous requests
    if (isFetchingRef.current) {
      return;
    }
    
    // Debounce: Don't fetch if we just fetched in the last 500ms
    const now = Date.now();
    if (now - lastFetchTimeRef.current < 500) {
      return;
    }
    
    isFetchingRef.current = true;
    lastFetchTimeRef.current = now;
    
    try {
      const response = await fetch(`/api/discussions/user-questions/${questionId}/vote?t=${Date.now()}`);
      if (response.ok) {
        const data = await response.json();
        if (data.upvotes !== undefined || data.downvotes !== undefined) {
          const freshUpvotes = data.upvotes ?? 0;
          const freshDownvotes = data.downvotes ?? 0;
          
          // Mark that we've fetched fresh votes to prevent overwriting with stale initial values
          hasFetchedFreshVotes.current = true;
          
          updateVoteState(questionId, 'user-question', {
            upvotes: freshUpvotes,
            downvotes: freshDownvotes,
            userVote: data.userVote || null,
            loading: false
          });
          // Use ref to call latest onVoteUpdate
          onVoteUpdateRef.current({ upvotes: freshUpvotes, downvotes: freshDownvotes });
        }
      }
    } catch (error) {
      // Fallback to initial values if fetch fails, but don't mark as fetched
      // so we can try again if initial values update
    } finally {
      isFetchingRef.current = false;
    }
  }, [questionId, updateVoteState]); // Stable dependencies - no onVoteUpdate

  // Initialize vote state if not already set, but only if we haven't fetched fresh votes yet
  useEffect(() => {
    const currentState = getVoteState(questionId, 'user-question');
    // Only initialize if global state is empty and we have initial values, and haven't fetched fresh votes
    // CRITICAL: Don't sync if initial values are 0-0, as this might be stale data from API
    if (!hasFetchedFreshVotes.current && (currentState.upvotes === undefined || currentState.downvotes === undefined) && initialUpvotes >= 0 && initialDownvotes >= 0) {
      // If initial values are 0-0, don't sync them - wait for fresh fetch
      if (initialUpvotes === 0 && initialDownvotes === 0) {
        // Don't sync 0-0 values - let fresh fetch handle it
        return;
      }
      
      updateVoteState(questionId, 'user-question', {
        upvotes: initialUpvotes,
        downvotes: initialDownvotes,
        userVote: null,
        loading: false
      });
    }
  }, [questionId, initialUpvotes, initialDownvotes, getVoteState, updateVoteState]);

  // Fetch fresh votes and load user vote on mount - ONLY if global state is empty
  useEffect(() => {
    // Only fetch if global state doesn't have vote counts (first time loading)
    // If global state already has values (from previous navigation), trust them
    const currentState = getVoteState(questionId, 'user-question');
    if (currentState.upvotes === undefined || currentState.downvotes === undefined) {
      // Global state is empty, so fetch fresh votes
      fetchFreshVotes();
    }
    
    if (isSignedIn) {
      loadUserVote(questionId, 'user-question');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId]); // Only depend on questionId, not the callback functions

  // REMOVED: Event listeners that were causing votes to reset when returning from discussion page
  // The global vote state already persists, so we don't need to refresh on visibility/focus changes
  // This prevents the 0-0 reset issue when navigating back from a discussion

  // Sync vote state changes to parent component (for optimistic UI updates)
  // Use a ref to prevent infinite loops from onVoteUpdate changing
  const lastSyncedUpvotes = useRef<number | undefined>(undefined);
  const lastSyncedDownvotes = useRef<number | undefined>(undefined);
  // onVoteUpdateRef is already defined above, so we reuse it here
  
  useEffect(() => {
    // Only update parent if voteState has been set (not undefined) AND values have changed
    if (voteState.upvotes !== undefined && 
        voteState.downvotes !== undefined &&
        (voteState.upvotes !== lastSyncedUpvotes.current || 
         voteState.downvotes !== lastSyncedDownvotes.current)) {
      lastSyncedUpvotes.current = voteState.upvotes;
      lastSyncedDownvotes.current = voteState.downvotes;
      // Use ref to call latest onVoteUpdate (defined above)
      onVoteUpdateRef.current({ 
        upvotes: voteState.upvotes, 
        downvotes: voteState.downvotes 
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voteState.upvotes, voteState.downvotes]); // Removed onVoteUpdate to prevent loops

  const handleVoteClick = async (value: 1 | -1) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    const voteType = value === 1 ? 'upvote' : 'downvote';
    
    // Immediate visual feedback
    setFlash(voteType === 'upvote' ? 'up' : 'down');
    setTimeout(() => setFlash(null), 200);

    // Handle the actual vote - let handleVote manage optimistic updates
    // The useEffect above will sync the state to parent automatically
    await handleVote(questionId, 'user-question', voteType);
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick(1)}
          animate={{ 
            color: flash === 'up' ? '#22c55e' : '#000',
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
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
            color: flash === 'down' ? '#ef4444' : '#000',
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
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
  );
}

function ArticleVoteButtons({ postId, initialUpvotes, initialDownvotes }: { postId: string, initialUpvotes: number, initialDownvotes: number }) {
  const { upvotes, downvotes, loading, handleVote } = useVote({ postId, initialUpvotes, initialDownvotes });
  const { isSignedIn } = useAuthSafe();
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [flash, setFlash] = useState<string>('');

  const handleVoteClick = async (value: 1 | -1) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    await handleVote(value);
    setFlash(value === 1 ? 'up' : 'down');
    setTimeout(() => setFlash(''), 200);
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick(1)}
          animate={{ 
            color: flash === 'up' ? '#22c55e' : '#000',
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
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
            color: flash === 'down' ? '#ef4444' : '#000',
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ color: { duration: 0.2 }, scale: { duration: 0.15 } }}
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
  );
}
