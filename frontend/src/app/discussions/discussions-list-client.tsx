"use client";

import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { useVotingSync } from '@/contexts/voting-sync-context';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { getCommentPoliticalAffiliation } from '@/lib/comment-political-affiliation';
import { generateApiUserId } from '@/lib/user-id-manager';
import { formatTimeAgo, safeRender, capitalizeAuthorName, cn } from '@/lib/utils';
import { iconActionMuted } from '@/lib/icon-action-classes';
import { isPlainEnter, handleTextareaEnterSubmit } from '@/lib/keyboard-submit';
import { submitButtonClassName } from '@/components/ui/button';
import { Trash2, X, Flag, Pin, Search, CheckCircle, Lock, Share2, Copy, Check, LogOut } from 'lucide-react';
import { UserReplyVoteButtons } from '@/components/ui/user-reply-vote-buttons';
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons';

// Helper function to clean author name by removing political affiliation suffix
const cleanAuthorName = (author: string | undefined) => {
  if (!author) return 'Anonymous';
  // Remove anything after the first | (political affiliation)
  return author.split('|')[0];
};

// Import the new clean political affiliation badge component
import { PoliticalAffiliationBadge } from '@/components/ui/political-affiliation-badge';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { ReferralBadge } from '@/components/ui/referral-badge';
import { UserLevelBadge } from '@/components/ui/user-level-badge';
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

import { useCommentVote } from '@/hooks/use-comment-vote';
import { useVote } from '@/hooks/use-vote';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { SignInPrompt } from '@/components/ui/signin-prompt';
import { useAuthNotification } from '@/hooks/use-auth-notification';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { ArticleModal } from '@/components/ui/article-modal';
import { DiscussionVoteButtons as DiscussionCardVoteButtons } from '@/components/ui/discussion-vote-buttons-global';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
  affiliationPrefsPending,
  handleDeleteComment,
  handleReportComment,
  reportReturnTo,
  showAuthorBadges,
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
  affiliationPrefsPending: boolean;
  handleDeleteComment: (id: string) => void;
  handleReportComment: (commentId: string, username: string, content: string) => void;
  reportReturnTo: string;
  /** Level/affiliation/referral — only standalone user discussions, not article-linked threads. */
  showAuthorBadges: boolean;
}) {
  const displayName = safeRender(cleanAuthorName(reply.author) || reply.user?.username || 'Anonymous');
  const authorUserId =
    reply.userId || (reply as { user_id?: string }).user_id || (reply.user as { id?: string } | undefined)?.id;

  return (
    <div data-reply-id={reply.id} className={discussionReplyThreadRowClass}>
      <div className="flex items-start gap-1.5">
        <DiscussionAuthorAvatar
          displayName={displayName}
          authorUserId={authorUserId}
          authorImageUrl={(reply as { authorImageUrl?: string | null }).authorImageUrl}
          size="sm"
        />
        <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between mb-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 pr-1 font-semibold text-xs text-gray-600">
            {displayName}
          </span>
          {showAuthorBadges && (
            <>
              <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(reply, user, getPreference, affiliationPrefsPending)} />
              <ReferralBadge referralCount={(reply.user as any)?.referralCount} />
            </>
          )}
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
                className={cn('rounded p-1 transition-colors', iconActionMuted)}
                aria-label="Delete reply"
              >
                <Trash2 size={12} />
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
                type: 'reply',
                returnTo: reportReturnTo,
              });

              window.location.href = `/report?${params.toString()}`;
            }}
            className={cn('rounded p-1 transition-colors', iconActionMuted)}
            aria-label="Report reply"
          >
            <Flag size={14} />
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
        <div className={cn('mt-3', discussionReplyComposerClass)}>
          <form onSubmit={handleSubmitReply}>
            <textarea
              ref={(el) => {
                if (el && replyingTo === reply.id) {
                  el.focus();
                  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className={discussionReplyTextareaClass}
              placeholder="Write a reply..."
              value={replyContent}
              onChange={(e) => setReplyContent(e.target.value)}
              onKeyDown={(e) => {
                if (!isPlainEnter(e)) return;
                e.preventDefault();
                handleSubmitReply(e);
              }}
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
      {reply.replies && Array.isArray(reply.replies) && reply.replies.length > 0 && (
        <div className="mt-3 space-y-4 border-l-2 border-gray-200 pl-3 dark:border-border">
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
              affiliationPrefsPending={affiliationPrefsPending}
              handleDeleteComment={handleDeleteComment}
              handleReportComment={handleReportComment}
              reportReturnTo={reportReturnTo}
              showAuthorBadges={showAuthorBadges}
            />
          ))}
        </div>
      )}
        </div>
      </div>
    </div>
  );
}

export default function DiscussionsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const postId = searchParams.get('postId');
  const effectiveTitle = searchParams.get('article');
  const articleId = searchParams.get('id');
  
  const { isSignedIn, getToken } = useAuthSafe();
  const { user } = useUserSafe();
  const { getPreference, setPreference, affiliationPrefsPending } = useUserPreferences();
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
  const [articleFilter, setArticleFilter] = useState<'popular' | 'recent' | 'oldest'>('recent')
  const [articleDiscussionSearch, setArticleDiscussionSearch] = useState('')
  const [articleDiscussionScopeFilter, setArticleDiscussionScopeFilter] = useState<
    'all' | 'pinned' | 'has_comments'
  >('all')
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
  const [activeTab, setActiveTab] = useState<'articles' | 'users' | 'private'>(() => {
    if (typeof window !== 'undefined') {
      const savedTab = localStorage.getItem('discussions-active-tab');
      return (savedTab === 'articles' || savedTab === 'users' || savedTab === 'private') ? savedTab : 'articles';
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
      // Ensure we're on the articles tab when viewing an article
      setActiveTab('articles');
      if (typeof window !== 'undefined') {
        localStorage.setItem('discussions-active-tab', 'articles');
      }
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

  // Filter and sort discussions based on articleId, search, scope, and sort settings
  useEffect(() => {
    if (activeTab !== 'articles') return;

    let filtered = [...articleDiscussions];

    if (articleId) {
      filtered = filtered.filter(
        (discussion) => discussion.articleId === articleId || discussion.article_id === articleId
      );
    }

    const q = articleDiscussionSearch.trim().toLowerCase();
    if (q) {
      filtered = filtered.filter((d) => {
        const title = (d.title || '').toLowerCase();
        const desc = (d.description || '').toLowerCase();
        const author = (d.author || '').toLowerCase();
        const src = (d.articleSource || d.article_source || '').toLowerCase();
        return title.includes(q) || desc.includes(q) || author.includes(q) || src.includes(q);
      });
    }

    if (articleDiscussionScopeFilter === 'pinned') {
      filtered = filtered.filter((d) => d.pinned);
    } else if (articleDiscussionScopeFilter === 'has_comments') {
      filtered = filtered.filter((d) => (d.commentCount || d.comment_count || 0) > 0);
    }

    const sorted = [...filtered].sort((a, b) => {
      switch (articleFilter) {
        case 'popular':
          return (b.upvotes || 0) - (a.upvotes || 0);
        case 'recent':
          return (
            new Date(b.createdAt || b.created_at).getTime() -
            new Date(a.createdAt || a.created_at).getTime()
          );
        case 'oldest':
          return (
            new Date(a.createdAt || a.created_at).getTime() -
            new Date(b.createdAt || b.created_at).getTime()
          );
        default:
          return (
            new Date(b.createdAt || b.created_at).getTime() -
            new Date(a.createdAt || a.created_at).getTime()
          );
      }
    });

    setSortedArticles(sorted);
  }, [
    articleDiscussions,
    articleId,
    articleFilter,
    activeTab,
    articleDiscussionSearch,
    articleDiscussionScopeFilter,
  ]);

  const articleDiscussionsBaseForTab = useMemo(() => {
    let f = [...articleDiscussions];
    if (articleId) {
      f = f.filter((d) => d.articleId === articleId || d.article_id === articleId);
    }
    return f;
  }, [articleDiscussions, articleId]);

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
    
    const discussionIdToRemove = confirmationModal.id;
    
    // Optimistic update: Remove from list immediately for instant UI feedback
    setArticleDiscussions(prev => prev.filter(d => d.id !== discussionIdToRemove));
    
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
          discussionId: discussionIdToRemove,
          persistentUserId: persistentUserId
        }),
        });
        
        if (!res.ok) {
        const errorData = await res.json();
        // Revert optimistic update on error
        fetchArticleDiscussions();
        throw new Error(errorData.error || 'Failed to leave discussion');
      }
      
        const responseData = await res.json();
        
        // Refresh from server to ensure consistency (but UI already updated optimistically)
        fetchArticleDiscussions();
        
        toast.success('Left discussion successfully');
    } catch (err: any) {
      // On error, refresh to restore correct state
      fetchArticleDiscussions();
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
    const accountEmail = user?.emailAddresses?.[0]?.emailAddress?.trim() || '';
    setReportForm((prev) => ({
      ...prev,
      email: prev.email || accountEmail,
    }));
    setShowReportModal(true);
  };

  const handleReportQuestion = (questionId: string, author: string, title: string, content: string) => {
    setReportData({ 
      questionId, 
      username: author, 
      content: `Question: "${title}"\n\nContent: "${content}"` 
    });
    const accountEmail = user?.emailAddresses?.[0]?.emailAddress?.trim() || '';
    setReportForm((prev) => ({
      ...prev,
      email: prev.email || accountEmail,
    }));
    setShowReportModal(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const submitEmail =
      reportForm.email?.trim() ||
      user?.emailAddresses?.[0]?.emailAddress?.trim() ||
      '';
    if (!reportData || !submitEmail || !reportForm.message) return;

    setIsSubmittingReport(true);
    try {
      const targetId = reportData.questionId || reportData.commentId || 'unknown';
      const reportType = reportData.questionId ? 'question' : 'comment';
      const response = await fetch('/api/report/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: reportType,
          targetId,
          reason: 'other',
          email: submitEmail,
          message: reportForm.message,
          content: reportData.content,
          username: reportData.username,
          forwardToFormspree: true,
          formspreeEndpoint: 'https://formspree.io/f/xrbypzqd'
        }),
      });

      if (response.ok) {
        setShowReportModal(false);
        setReportData(null);
        setReportForm({ email: '', message: '' });
        const back = pathname || '/discussions';
        router.push(`/report/thank-you?returnTo=${encodeURIComponent(back)}`);
      } else {
        const result = await response.json().catch(() => null);
        toast.error(result?.error || 'Failed to submit report');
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
        <div className="w-full max-w-none px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-6">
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
              <button
                onClick={() => setActiveTab('private')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'private'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Private Discussions
              </button>
            </div>
          </div>
          {/* Tab Content */}
          {activeTab === 'articles' ? (
            <div className="space-y-6">
              {articleDiscussions.length === 0 ? (
                <div className="rounded-lg bg-white p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">Article discussions</h3>
                  </div>
                  <p className="mb-4 text-sm text-gray-600">
                    Join a thread by commenting on a news article. Your joined discussions appear below; pin important
                    threads or leave when you are done.
                  </p>
                  <div className="flex justify-end">
                    <Link
                      href="/"
                      className={cn(
                        submitButtonClassName,
                        'inline-flex h-auto min-h-10 items-center rounded-lg px-4 py-2'
                      )}
                    >
                      Browse news
                    </Link>
                  </div>
                </div>
              ) : null}

              {articleDiscussions.length > 0 && (
                <div className="mb-6">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search discussions by title, content, source, or author..."
                      value={articleDiscussionSearch}
                      onChange={(e) => setArticleDiscussionSearch(e.target.value)}
                      className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 focus:border-transparent focus:ring-2 focus:ring-blue-500"
                    />
                    {articleDiscussionSearch ? (
                      <button
                        type="button"
                        onClick={() => setArticleDiscussionSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 transform text-gray-400 hover:text-gray-600"
                        aria-label="Clear search"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                  {(articleDiscussionSearch.trim() || articleDiscussionScopeFilter !== 'all') && (
                    <p className="mt-2 text-sm text-gray-600">
                      {sortedArticles.length} of {articleDiscussionsBaseForTab.length} discussions match
                      {articleDiscussionSearch.trim() ? ` "${articleDiscussionSearch.trim()}"` : ''}
                      {articleDiscussionScopeFilter !== 'all'
                        ? ` (${articleDiscussionScopeFilter === 'pinned' ? 'pinned only' : 'with comments'})`
                        : ''}
                    </p>
                  )}
                </div>
              )}

              {articleDiscussions.length > 0 && (
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Article Discussions ({articleDiscussions.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <span id="article-scope-filter-label" className="text-sm text-gray-600">
                      Filter:
                    </span>
                    <Select
                      value={articleDiscussionScopeFilter}
                      onValueChange={(v) =>
                        setArticleDiscussionScopeFilter(v as 'all' | 'pinned' | 'has_comments')
                      }
                    >
                      <SelectTrigger
                        id="article-scope-filter"
                        className="h-9 w-[180px] border-gray-300 bg-white"
                        aria-labelledby="article-scope-filter-label"
                      >
                        <SelectValue placeholder="Filter" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Discussions</SelectItem>
                        <SelectItem value="pinned">Pinned only</SelectItem>
                        <SelectItem value="has_comments">Has comments</SelectItem>
                      </SelectContent>
                    </Select>
                    <span id="article-filter-label" className="ml-0 text-sm text-gray-600 sm:ml-2">
                      Sort by:
                    </span>
                    <Select
                      value={articleFilter}
                      onValueChange={(v) => setArticleFilter(v as 'popular' | 'recent' | 'oldest')}
                    >
                      <SelectTrigger
                        id="article-filter"
                        className="h-9 w-[160px] border-gray-300 bg-white"
                        aria-labelledby="article-filter-label"
                      >
                        <SelectValue placeholder="Sort" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="popular">Most Popular</SelectItem>
                        <SelectItem value="recent">Most Recent</SelectItem>
                        <SelectItem value="oldest">Oldest</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {articleDiscussions.length > 0 && sortedArticles.length > 0 ? (
                <div className="space-y-4">
                  {sortedArticles.map((discussion) => {
                    const created = discussion.createdAt ? new Date(discussion.createdAt) : new Date();
                    const commentCount = discussion.commentCount || discussion.comment_count || 0;
                    const authorDisplay = safeRender(
                      cleanAuthorName(discussion.author) ||
                        discussion.articleSource ||
                        discussion.article_source ||
                        discussion.user?.username ||
                        'Anonymous'
                    );

                    const openArticleDiscussion = () => {
                      if (discussion.type === 'user') {
                        window.location.href = `/discussions/${discussion.id}`;
                      } else {
                        handleSelectDiscussion(discussion);
                      }
                    };

                    return (
                      <div
                        key={discussion.id}
                        className="relative cursor-pointer rounded-lg border border-gray-200 bg-white p-6 transition-colors hover:bg-gray-50/90"
                        onClick={openArticleDiscussion}
                      >
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 pr-2">
                            <h3 className="text-lg font-semibold leading-snug text-gray-900">{discussion.title}</h3>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {discussion.pinned && (
                              <span className="flex items-center gap-1 rounded-full bg-yellow-100 px-2 py-1 text-xs text-yellow-800">
                                <Pin size={12} />
                                Pinned
                              </span>
                            )}
                            {isSignedIn && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const params = new URLSearchParams({
                                    questionId: discussion.id,
                                    username: authorDisplay,
                                    title: discussion.title || '',
                                    content: discussion.description || discussion.content || '',
                                    type: 'discussion',
                                    returnTo: pathname || '/discussions',
                                  });
                                  window.location.href = `/report?${params.toString()}`;
                                }}
                                className={cn('rounded-md p-2 transition-colors', iconActionMuted)}
                                aria-label="Report discussion"
                              >
                                <Flag size={16} />
                              </button>
                            )}
                            {isSignedIn && discussion.userId === user?.id && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handlePinDiscussion(discussion.id, !discussion.pinned);
                                }}
                                className="rounded-md p-2 transition-colors"
                                aria-label={discussion.pinned ? 'Unpin discussion' : 'Pin discussion'}
                              >
                                {discussion.pinned ? (
                                  <Pin
                                    size={16}
                                    className="text-yellow-600 transition-colors hover:text-yellow-700"
                                  />
                                ) : (
                                  <Pin
                                    size={16}
                                    className="text-gray-400 transition-colors hover:text-yellow-600"
                                  />
                                )}
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="mb-3 text-sm text-gray-500">
                          Asked by {authorDisplay}
                          <span className="ml-2">• {formatTimeAgo(created)}</span>
                        </p>

                        {discussion.type !== 'user' && discussion.topComment && (
                          <div className="mb-4 rounded-lg border border-gray-200 border-l-2 border-l-gray-300 bg-gray-50 p-3 pl-4 dark:border-border dark:border-l-border dark:bg-muted/30">
                            <div className="mb-1 flex items-start">
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-gray-700">
                                    {cleanAuthorName(discussion.topComment.author) ||
                                      discussion.topComment.user?.username ||
                                      'Anonymous'}
                                  </span>
                                  <span className="text-xs text-gray-500">
                                    {formatTimeAgo(
                                      discussion.topComment.createdAt
                                        ? new Date(discussion.topComment.createdAt)
                                        : new Date()
                                    )}
                                  </span>
                                  <div className="ml-auto flex items-center gap-2 text-xs tabular-nums text-gray-600">
                                    <span className="inline-flex items-center gap-0.5 text-green-600">
                                      <VoteUpIcon className="h-2.5 w-2.5 shrink-0" />
                                      {commentVotes[discussion.topComment.id]?.upvotes ?? 0}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 text-red-600">
                                      <VoteDownIcon className="h-2.5 w-2.5 shrink-0" />
                                      {commentVotes[discussion.topComment.id]?.downvotes ?? 0}
                                    </span>
                                  </div>
                                </div>
                                <p className="mt-1 line-clamp-2 text-sm text-gray-600">
                                  {discussion.topComment.content}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-3 text-sm">
                            <div onClick={(e) => e.stopPropagation()}>
                              <DiscussionCardVoteButtons
                                discussionId={discussion.id}
                                initialUpvotes={discussion.upvotes ?? 0}
                                initialDownvotes={discussion.downvotes ?? 0}
                                onVoteUpdate={() => {}}
                              />
                            </div>
                            <span className="text-gray-500">
                              • {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openArticleDiscussion();
                              }}
                              className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-700"
                            >
                              View Discussion →
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteDiscussion(discussion.id);
                              }}
                              className={cn('rounded-md p-2 transition-colors', iconActionMuted)}
                              aria-label="Leave discussion"
                              title="Leave discussion"
                            >
                              <LogOut className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : articleDiscussions.length > 0 ? (
                <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50/80 py-12 text-center">
                  <p className="mb-2 text-muted-foreground">No discussions match your search or filters.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setArticleDiscussionSearch('');
                      setArticleDiscussionScopeFilter('all');
                    }}
                    className="text-sm font-medium text-blue-600 hover:text-blue-800"
                  >
                    Clear search and filters
                  </button>
                </div>
              ) : (
                <div className="py-12 text-center">
                  <p className="mb-4 text-muted-foreground">You haven&apos;t joined any article discussions yet.</p>
                  <p className="text-sm text-gray-500">Comment on articles from the feed to join a discussion.</p>
                </div>
              )}
            </div>
          ) : activeTab === 'users' ? (
            <UserDiscussionsTab 
              onDeleteQuestion={handleDeleteUserQuestion}
              onDeleteAnswer={handleDeleteUserAnswer}
              getPreference={getPreference}
              affiliationPrefsPending={affiliationPrefsPending}
              onReportQuestion={handleReportQuestion}
            />
          ) : activeTab === 'private' ? (
            <PrivateDiscussionsTab 
              getPreference={getPreference}
              affiliationPrefsPending={affiliationPrefsPending}
            />
          ) : null}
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

  const showAuthorBadgesOnThread =
    Boolean(
      selectedDiscussion &&
        String(selectedDiscussion.type || '').toLowerCase() === 'user' &&
        !(selectedDiscussion.articleId || selectedDiscussion.article_id)
    );

  return (
    <>
      <div className="w-full max-w-none px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="mb-2">
            <h1 className="text-3xl font-bold">Discussions</h1>
          </div>
        {loading && (postId || articleId || effectiveTitle) && (
          <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm mb-6">
            <div className="flex items-center justify-center py-12">
              <div className="flex flex-col items-center space-y-4">
                <LoadingSpinner size="xl" />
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
                <LoadingSpinner size="xl" />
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
                        <LoadingSpinner size="sm" className="text-white" />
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
                <button
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    if (article.url && article.url.startsWith('http')) {
                      // If we have a valid URL, open it immediately
                      window.open(article.url, '_blank', 'noopener,noreferrer');
                    } else if (article.id || articleId) {
                      // Try to fetch the article URL
                      try {
                        const articleIdToFetch = article.id || articleId;
                        const titleParam = article.title ? `?title=${encodeURIComponent(article.title)}` : '';
                        const articleResponse = await fetch(`/api/posts/${encodeURIComponent(String(articleIdToFetch))}${titleParam}`);
                        
                        if (articleResponse.ok) {
                          const articleData = await articleResponse.json();
                          const url = articleData.url || articleData.newsUrl;
                          
                          if (url && url.startsWith('http')) {
                            window.open(url, '_blank', 'noopener,noreferrer');
                            return;
                          }
                        }
                        
                        // Try search API as fallback
                        if (article.title) {
                          const searchResponse = await fetch(`/api/search?q=${encodeURIComponent(article.title)}&limit=1`);
                          if (searchResponse.ok) {
                            const searchData = await searchResponse.json();
                            const results = searchData.results || [];
                            if (results.length > 0 && results[0].url && results[0].url.startsWith('http')) {
                              window.open(results[0].url, '_blank', 'noopener,noreferrer');
                              return;
                            }
                          }
                        }
                        
                        alert('Unable to find the article URL. Please try searching for the article.');
                      } catch (error) {
                        // Silently handle article URL fetch errors
                        alert('Error loading article. Please try again.');
                      }
                    } else {
                      alert('No article information available.');
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-sm font-medium cursor-pointer"
                  type="button"
                >
                  Read Full Article
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </button>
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
                  <span className="bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-medium">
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
            <div className="flex items-center flex-wrap gap-2 mt-2 text-sm text-gray-500">
              <span>By</span>
              <DiscussionAuthorAvatar
                displayName={safeRender(cleanAuthorName(selectedDiscussion.author) || selectedDiscussion.user?.username || 'Anonymous')}
                authorUserId={
                  selectedDiscussion.user_id ||
                  selectedDiscussion.userId ||
                  selectedDiscussion.user?.id
                }
                authorImageUrl={(selectedDiscussion as { authorImageUrl?: string | null }).authorImageUrl}
                size="sm"
              />
              {showAuthorBadgesOnThread && (
                <UserLevelBadge userId={selectedDiscussion.user_id || selectedDiscussion.user?.id} />
              )}
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="font-medium text-gray-700">
                  {safeRender(cleanAuthorName(selectedDiscussion.author) || selectedDiscussion.user?.username || 'Anonymous')}
                </span>
                {showAuthorBadgesOnThread && (
                  <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(selectedDiscussion, user, getPreference, affiliationPrefsPending)} />
                )}
              </span>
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
            <span id="comment-filter-label" className="text-sm text-gray-600">Sort by:</span>
            <Select
              value={commentFilter}
              onValueChange={(v) => setCommentFilter(v as 'popular' | 'recent' | 'oldest')}
            >
              <SelectTrigger
                id="comment-filter"
                className="w-[160px] h-9 border-gray-300 bg-white"
                aria-labelledby="comment-filter-label"
              >
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="popular">Most Popular</SelectItem>
                <SelectItem value="recent">Most Recent</SelectItem>
                <SelectItem value="oldest">Oldest</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}
      
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center space-y-4">
            <LoadingSpinner size="lg" />
            <p className="text-gray-600">Loading comments...</p>
          </div>
        </div>
      ) : error ? (
        <div className="text-red-500 font-medium mb-4">{error}</div>
      ) : comments.length > 0 ? (
        <div className="space-y-4">
          {sortedComments.map((comment) => (
            <div key={comment.id} className="bg-white rounded-lg p-4 border border-gray-200">
              <div className="flex items-start gap-2 mb-2">
                <DiscussionAuthorAvatar
                  displayName={safeRender(cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous')}
                  authorUserId={comment.userId || (comment as { user_id?: string }).user_id || (comment.user as { id?: string } | undefined)?.id}
                  authorImageUrl={(comment as { authorImageUrl?: string | null }).authorImageUrl}
                />
                <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold text-sm text-gray-700">
                  {cleanAuthorName(comment.author) || comment.user?.username || 'Anonymous'}
                </span>
                {showAuthorBadgesOnThread && (
                  <>
                    <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(comment, user, getPreference, affiliationPrefsPending)} />
                    <ReferralBadge referralCount={(comment.user as any)?.referralCount} />
                  </>
                )}
                <span className="text-xs text-gray-500">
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
                      className={cn('ml-auto rounded p-1 transition-colors', iconActionMuted)}
                      aria-label="Delete comment"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null;
                })()}
                </div>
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
                        type: 'comment',
                        returnTo: pathname || '/discussions',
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
                <div className="ml-2 mt-2 space-y-2">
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
                      affiliationPrefsPending={affiliationPrefsPending}
                      handleDeleteComment={handleDeleteComment}
                      handleReportComment={handleReportComment}
                      reportReturnTo={pathname || '/discussions'}
                      showAuthorBadges={showAuthorBadgesOnThread}
                    />
                  ))}
                </div>
              )}

              {/* Reply form */}
              {replyingTo === comment.id && (
                <form onSubmit={handleSubmitReply} className={cn('mt-3', discussionReplyComposerClass)}>
                  <textarea
                    ref={(el) => {
                      if (el && replyingTo === comment.id) {
                        el.focus();
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }}
                    className={discussionReplyTextareaClass}
                    placeholder="Write a reply..."
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    onKeyDown={(e) => {
                      if (!isPlainEnter(e)) return;
                      e.preventDefault();
                      handleSubmitReply(e);
                    }}
                    disabled={isSubmittingReply}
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
          ))}
        </div>
      ) : (
        <div className="text-muted-foreground">No comments yet.</div>
      )}

      {isSignedIn ? (
        <form onSubmit={handleCommentSubmit} className={discussionMainReplyComposerClass}>
          <textarea
            className={discussionReplyTextareaClass}
            placeholder={selectedDiscussion ? 'Add a reply...' : 'Add a comment...'}
            value={commentInput}
            onChange={(e) => setCommentInput(e.target.value)}
            onKeyDown={(e) => {
              if (!isPlainEnter(e)) return;
              e.preventDefault();
              handleCommentSubmit(e);
            }}
            disabled={submitting}
            rows={3}
          />
          <div className={discussionReplyFormActionsClass}>
            <button
              type="submit"
              disabled={submitting || !commentInput.trim()}
              className={cn(submitButtonClassName, 'px-4 py-2 text-sm h-auto min-h-9 rounded-lg')}
            >
              {submitting ? 'Posting...' : selectedDiscussion ? 'Post Reply' : 'Post Comment'}
            </button>
          </div>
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
                  onKeyDown={(e) => handleTextareaEnterSubmit(e)}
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
                  className={cn(submitButtonClassName, 'flex-1 px-4 py-2 text-sm h-auto min-h-10')}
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

// Private Discussions Tab Component
function PrivateDiscussionsTab({
  getPreference,
  affiliationPrefsPending,
}: { 
  getPreference: (key: string, defaultValue?: string) => string;
  affiliationPrefsPending: boolean;
}) {
  const { isSignedIn, getToken } = useAuthSafe();
  const { user } = useUserSafe();
  
  // Private discussion state
  const [showPrivateForm, setShowPrivateForm] = useState(false);
  const [newPrivateTitle, setNewPrivateTitle] = useState('');
  const [newPrivateContent, setNewPrivateContent] = useState('');
  const [isSubmittingPrivate, setIsSubmittingPrivate] = useState(false);
  const [createdPrivateCode, setCreatedPrivateCode] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  // Initialize joinAsGuest - default to true (will be corrected by useEffect if user is signed in)
  const [joinAsGuest, setJoinAsGuest] = useState(true);
  const [guestUsername, setGuestUsername] = useState('');
  const [privateDiscussions, setPrivateDiscussions] = useState<any[]>([]);
  const [loadingPrivate, setLoadingPrivate] = useState(false);
  const [leavingDiscussionId, setLeavingDiscussionId] = useState<string | null>(null);
  const [privateDiscussionConfirmation, setPrivateDiscussionConfirmation] = useState<{
    isOpen: boolean;
    discussionId: string | null;
    isCreator: boolean;
  }>({
    isOpen: false,
    discussionId: null,
    isCreator: false
  });
  const [copiedShareLink, setCopiedShareLink] = useState<string | null>(null);

  useEffect(() => {
    if (isSignedIn) {
      fetchPrivateDiscussions();
      // If user signs in, uncheck guest option
      setJoinAsGuest(false);
      setGuestUsername('');
    } else if (isSignedIn === false) {
      // If user is definitively not signed in, auto-check guest option
      // (Don't set if isSignedIn is undefined - wait for auth to load)
      setJoinAsGuest(true);
    }
  }, [isSignedIn]);
  
  useEffect(() => {
    // Listen for refresh events
    const handleRefresh = () => {
      if (isSignedIn) {
        fetchPrivateDiscussions();
      }
    };
    
    window.addEventListener('refreshUserQuestions', handleRefresh);
    
    return () => {
      window.removeEventListener('refreshUserQuestions', handleRefresh);
    };
  }, [isSignedIn]);

  const fetchPrivateDiscussions = async () => {
    if (!isSignedIn) return;
    
    try {
      setLoadingPrivate(true);
      const token = await getToken();
      const headers: Record<string, string> = {};
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Include userId as query parameter for fallback authentication
      const url = `/api/discussions/private/list${user?.id ? `?userId=${encodeURIComponent(user.id)}` : ''}`;

      const response = await fetch(url, {
        headers
      });

      if (response.ok) {
        const data = await response.json();
        setPrivateDiscussions(data.discussions || []);
      }
    } catch (error) {
      // Silently handle errors
    } finally {
      setLoadingPrivate(false);
    }
  };

  const handleSubmitPrivateDiscussion = async () => {
    if (!isSignedIn) {
      return;
    }

    if (!newPrivateTitle.trim()) {
      toast.error('Please enter a title for your private discussion');
      return;
    }

    if (!newPrivateContent.trim()) {
      toast.error('Please enter content for your private discussion');
      return;
    }

    try {
      setIsSubmittingPrivate(true);
      
      const username = user?.username || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'Anonymous';
      
      const token = await getToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/discussions/private/create', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: newPrivateTitle.trim(),
          content: newPrivateContent.trim(),
          username: username,
          userId: user?.id || null,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setCreatedPrivateCode(data.privateCode);
        setNewPrivateTitle('');
        setNewPrivateContent('');
        setShowPrivateForm(false);
        toast.success(`Private discussion created! Your code is: ${data.privateCode}`);
        fetchPrivateDiscussions();
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to create private discussion');
      }
    } catch (error) {
      toast.error('Error creating private discussion');
    } finally {
      setIsSubmittingPrivate(false);
    }
  };

  const handleJoinPrivateDiscussion = async () => {
    if (!joinCode.trim() || joinCode.length !== 5) {
      toast.error('Please enter a valid 5-digit code');
      return;
    }

    // If joining as guest, validate username
    if (joinAsGuest) {
      const { validateGuestUsername } = await import('@/lib/profanity-filter');
      const validation = validateGuestUsername(guestUsername);
      if (!validation.isValid) {
        toast.error(validation.error || 'Invalid username');
        return;
      }
    } else if (!isSignedIn) {
      toast.error('Please sign in or join as a guest');
      return;
    }

    try {
      setIsJoining(true);
      
      const token = await getToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/discussions/private/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          privateCode: joinCode.trim(),
          userId: user?.id || null,
          isGuest: joinAsGuest,
          guestUsername: joinAsGuest ? guestUsername.trim() : undefined,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setJoinCode('');
        
        // If guest, store the guest info in localStorage
        if (joinAsGuest && data.guestUserId && data.guestUsername) {
          const guestInfo = {
            discussionId: data.discussion.id,
            guestUserId: data.guestUserId,
            guestUsername: data.guestUsername,
            joinedAt: new Date().toISOString(),
          };
          localStorage.setItem(`guest_${data.discussion.id}`, JSON.stringify(guestInfo));
        }
        
        toast.success(data.message || 'Successfully joined private discussion!');
        
        // Redirect to the discussion page
        if (data.discussion?.id) {
          const userIdParam = joinAsGuest && data.guestUserId 
            ? `?userId=${encodeURIComponent(data.guestUserId)}&guest=true`
            : user?.id 
            ? `?userId=${encodeURIComponent(user.id)}`
            : '';
          window.location.href = `/discussions/${data.discussion.id}${userIdParam}`;
        } else {
          fetchPrivateDiscussions();
        }
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to join private discussion');
      }
    } catch (error) {
      toast.error('Error joining private discussion');
    } finally {
      setIsJoining(false);
    }
  };

  const handleLeavePrivateDiscussion = (discussionId: string) => {
    if (!isSignedIn) {
      return;
    }

    const discussion = privateDiscussions.find(d => d.id === discussionId);
    const isCreator = discussion?.user_id === user?.id;
    
    // Show confirmation modal instead of native confirm
    setPrivateDiscussionConfirmation({
      isOpen: true,
      discussionId,
      isCreator
    });
  };

  const confirmLeavePrivateDiscussion = async () => {
    const { discussionId, isCreator } = privateDiscussionConfirmation;
    if (!discussionId) return;

    try {
      setLeavingDiscussionId(discussionId);
      
      const token = await getToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch('/api/discussions/private/leave', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          discussionId,
          userId: user?.id || null,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(data.message || (isCreator ? 'Successfully deleted private discussion' : 'Successfully left private discussion'));
        // Optimistically remove from list
        setPrivateDiscussions(prev => prev.filter(d => d.id !== discussionId));
        fetchPrivateDiscussions(); // Refresh to ensure consistency
      } else {
        const error = await response.json();
        toast.error(error.error || (isCreator ? 'Failed to delete private discussion' : 'Failed to leave private discussion'));
      }
    } catch (error) {
      toast.error(isCreator ? 'Error deleting private discussion' : 'Error leaving private discussion');
    } finally {
      setLeavingDiscussionId(null);
      setPrivateDiscussionConfirmation({ isOpen: false, discussionId: null, isCreator: false });
    }
  };

  /** Purple-only focus (no browser blue outline) — universal on this tab */
  const privateFieldFocus =
    'focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-0 focus:border-purple-300';

  return (
    <div className="space-y-6">
      {/* Start Private Discussion Form */}
      <div className="bg-white rounded-lg p-6 border border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Start a Private Discussion</h3>
        </div>
        
        <div className="space-y-4">
          <div>
            <input
              type="text"
              value={newPrivateTitle}
              onChange={(e) => setNewPrivateTitle(e.target.value)}
              onKeyDown={(e) => {
                if (!isPlainEnter(e)) return;
                e.preventDefault();
                if (
                  !isSubmittingPrivate &&
                  newPrivateTitle.trim() &&
                  newPrivateContent.trim() &&
                  isSignedIn
                ) {
                  handleSubmitPrivateDiscussion();
                }
              }}
              placeholder="Private discussion title (required)"
              className={cn('w-full rounded-lg border border-gray-300 p-3', privateFieldFocus)}
              maxLength={100}
            />
          </div>
          <textarea
            value={newPrivateContent}
            onChange={(e) => setNewPrivateContent(e.target.value)}
            onKeyDown={(e) => {
              if (!isPlainEnter(e)) return;
              e.preventDefault();
              if (
                !isSubmittingPrivate &&
                newPrivateTitle.trim() &&
                newPrivateContent.trim() &&
                isSignedIn
              ) {
                handleSubmitPrivateDiscussion();
              }
            }}
            placeholder="What's on your mind? Start a private discussion..."
            className={cn('w-full resize-none rounded-lg border border-gray-300 p-3', privateFieldFocus)}
            rows={3}
          />
          <div className="flex justify-between items-center">
            <p className="text-sm text-gray-600">
              A 5-digit code will be generated for others to join
            </p>
            <button
              type="button"
              onClick={handleSubmitPrivateDiscussion}
              disabled={isSubmittingPrivate || !newPrivateTitle.trim() || !newPrivateContent.trim() || !isSignedIn}
              className={cn(submitButtonClassName, 'px-4 py-2 h-auto min-h-10 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed')}
            >
              {isSubmittingPrivate ? 'Creating...' : 'Create Private Discussion'}
            </button>
          </div>
        </div>
      </div>

      {/* Private Code Display - Show even after form is closed */}
      {createdPrivateCode && (
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-purple-900">Your Private Discussion Code:</p>
            <button
              onClick={() => setCreatedPrivateCode(null)}
              className="text-purple-600 hover:text-purple-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <code className="text-2xl font-bold text-purple-700 bg-white px-4 py-2 rounded border-2 border-purple-300">
              {createdPrivateCode}
            </code>
            <button
              onClick={() => {
                navigator.clipboard.writeText(createdPrivateCode);
                toast.success('Code copied to clipboard!');
              }}
              className="px-3 py-1 text-sm bg-purple-600 text-white rounded hover:bg-purple-700"
            >
              Copy
            </button>
          </div>
          <p className="text-xs text-purple-700 mt-2">Share this code with others to let them join your private discussion</p>
        </div>
      )}

      {/* Join Private Discussion Form */}
      <div className="bg-white rounded-lg p-6 border border-gray-200">
        <h3 className="text-lg font-semibold mb-4">Join Private Discussion</h3>
        
        {/* Guest Option - Only show when NOT signed in */}
        {!isSignedIn && (
          <>
            <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800">
                Join as a guest participant. No account required.
              </p>
            </div>
            
            {/* Guest Username Input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Display Name
              </label>
              <input
                type="text"
                value={guestUsername}
                onChange={(e) => setGuestUsername(e.target.value)}
                placeholder="Enter your display name (2-30 characters)"
                className={cn('w-full rounded-lg border border-gray-300 p-3', privateFieldFocus)}
                maxLength={30}
              />
              <p className="text-xs text-gray-500 mt-1">
                This name will be displayed with your contributions in this discussion.
              </p>
            </div>
          </>
        )}

        <div className="flex gap-2">
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 5))}
            placeholder="Enter 5-digit code"
            className={cn(
              'flex-1 rounded-lg border border-gray-300 p-3 text-center font-mono text-2xl tracking-widest',
              privateFieldFocus
            )}
            maxLength={5}
          />
          <button
            onClick={handleJoinPrivateDiscussion}
            disabled={
              isJoining || 
              joinCode.length !== 5 || 
              (joinAsGuest && !guestUsername.trim()) ||
              (!joinAsGuest && !isSignedIn)
            }
            className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isJoining ? 'Joining...' : 'Join'}
          </button>
        </div>
      </div>
      
      {/* Private Discussions List */}
      {isSignedIn && (
        <div className="bg-white rounded-lg p-6 border border-gray-200">
          <h3 className="text-lg font-semibold mb-4">
            Private Discussions ({privateDiscussions.length})
          </h3>
          {loadingPrivate ? (
            <div className="text-center py-8">
              <LoadingSpinner size="md" className="mx-auto mb-2" />
              <p className="text-gray-600">Loading private discussions...</p>
            </div>
          ) : privateDiscussions.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              You haven't joined any private discussions yet. Create one or join with a code above!
            </p>
          ) : (
            <div className="space-y-4">
              {privateDiscussions.map((discussion) => (
                <div key={discussion.id} className="border border-purple-300 rounded-lg p-4 hover:shadow-md transition-shadow relative">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-semibold text-lg">{discussion.title}</h4>
                    {/* Private Code Display - Small in corner */}
                    {discussion.private_code && (
                      <div className="ml-auto flex items-center gap-1 text-xs text-purple-600">
                        <span className="font-mono font-semibold">{discussion.private_code}</span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(discussion.private_code);
                            toast.success('Code copied!');
                          }}
                          className="px-1.5 py-0.5 text-xs bg-purple-100 hover:bg-purple-200 text-purple-700 rounded transition-colors"
                          title="Copy code"
                        >
                          Copy
                        </button>
                      </div>
                    )}
                  </div>
                  <p className="text-gray-700 mb-3 line-clamp-2">{discussion.content}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <span>Asked by <UserLevelBadge userId={discussion.user_id || (discussion.user as any)?.id} /></span>
                      <span>{cleanAuthorName(discussion.author)}</span>
                      <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(discussion, user, getPreference, affiliationPrefsPending)} />
                      <span>•</span>
                      <span>{formatTimeAgo(new Date(discussion.created_at || discussion.createdAt))}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {/* Share Link Button */}
                      {discussion.private_code && (
                        <button
                          onClick={async () => {
                            const shareUrl = typeof window !== 'undefined' 
                              ? `${window.location.origin}/discussions/${discussion.id}?code=${discussion.private_code}`
                              : `/discussions/${discussion.id}?code=${discussion.private_code}`;
                            try {
                              await navigator.clipboard.writeText(shareUrl);
                              setCopiedShareLink(discussion.id);
                              toast.success('Share link copied!');
                              setTimeout(() => setCopiedShareLink(null), 2000);
                            } catch (err) {
                              // Silently handle copy errors
                              toast.error('Failed to copy link');
                            }
                          }}
                          className="px-3 py-2 text-sm text-purple-600 hover:text-purple-700 hover:bg-purple-50 rounded-lg transition-colors flex items-center gap-1.5"
                          title="Copy share link"
                        >
                          {copiedShareLink === discussion.id ? (
                            <>
                              <Check className="w-4 h-4" />
                              Copied!
                            </>
                          ) : (
                            <>
                              <Share2 className="w-4 h-4" />
                              Share
                            </>
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => handleLeavePrivateDiscussion(discussion.id)}
                        disabled={leavingDiscussionId === discussion.id}
                        className="px-3 py-2 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title={discussion.user_id === user?.id ? 'Delete discussion' : 'Leave discussion'}
                      >
                        {leavingDiscussionId === discussion.id ? (
                          'Leaving...'
                        ) : discussion.user_id === user?.id ? (
                          'Delete'
                        ) : (
                          'Leave'
                        )}
                      </button>
                      <a
                        href={`/discussions/${discussion.id}${user?.id ? `?userId=${encodeURIComponent(user.id)}` : ''}${discussion.private_code ? `&code=${discussion.private_code}` : ''}`}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors text-sm"
                      >
                        View Discussion →
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirmation Modal for Leave/Delete Private Discussion */}
      <ConfirmationModal
        isOpen={privateDiscussionConfirmation.isOpen}
        onClose={() => setPrivateDiscussionConfirmation({ isOpen: false, discussionId: null, isCreator: false })}
        onConfirm={confirmLeavePrivateDiscussion}
        title={privateDiscussionConfirmation.isCreator ? 'Delete Private Discussion' : 'Leave Private Discussion'}
        message={privateDiscussionConfirmation.isCreator 
          ? 'Are you sure you want to delete this private discussion? This will permanently delete the discussion and all its replies. This action cannot be undone.'
          : 'Are you sure you want to leave this private discussion? You will no longer have access to it, but the discussion will remain for other members.'}
        confirmText={privateDiscussionConfirmation.isCreator ? 'Delete' : 'Leave'}
        cancelText="Cancel"
        variant="danger"
        loading={leavingDiscussionId !== null}
      />
    </div>
  );
}

// User Discussions Tab Component
function UserDiscussionsTab({
  onDeleteQuestion, 
  onDeleteAnswer,
  getPreference,
  affiliationPrefsPending,
  onReportQuestion
}: { 
  onDeleteQuestion: (questionId: string) => void;
  onDeleteAnswer: (answerId: string) => void;
  getPreference: (key: string, defaultValue?: string) => string;
  affiliationPrefsPending: boolean;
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
  const [privacyFilter, setPrivacyFilter] = useState<'all' | 'private' | 'public'>('all');
  const { isSignedIn, getToken } = useAuthSafe();
  const { user } = useUserSafe();

  // Filter and sort questions based on search term and sort option
  const filteredAndSortedQuestions = Array.isArray(userQuestions) ? userQuestions
    .filter(question => {
      // Filter by privacy
      if (privacyFilter === 'private' && !question.is_private) return false;
      if (privacyFilter === 'public' && question.is_private) return false;
      
      // Filter by search term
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
          // Questions fetched successfully
        }
        setUserQuestions(data.questions || []);
      }
    } catch (error) {
      // Silently handle errors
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
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Start a Discussion</h3>
        </div>
        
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
                if (!isPlainEnter(e)) return;
                e.preventDefault();
                handleSubmitQuestion();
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
              if (!isPlainEnter(e)) return;
              e.preventDefault();
              handleSubmitQuestion();
            }}
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSubmitQuestion}
              disabled={isSubmitting || !newQuestionTitle.trim() || !newQuestion.trim()}
              className={cn(submitButtonClassName, 'px-4 py-2 h-auto min-h-10 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed')}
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
            <span id="privacy-filter-label" className="text-sm text-gray-600">Filter:</span>
            <Select
              value={privacyFilter}
              onValueChange={(v) => setPrivacyFilter(v as 'all' | 'private' | 'public')}
            >
              <SelectTrigger
                id="privacy-filter"
                className="w-[160px] h-9 border-gray-300 bg-white"
                aria-labelledby="privacy-filter-label"
              >
                <SelectValue placeholder="Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Discussions</SelectItem>
                <SelectItem value="private">Private Only</SelectItem>
                <SelectItem value="public">Public Only</SelectItem>
              </SelectContent>
            </Select>
            <span id="user-sort-filter-label" className="text-sm text-gray-600 ml-2">Sort by:</span>
            <Select
              value={sortBy}
              onValueChange={(v) => setSortBy(v as 'recent' | 'oldest' | 'popular')}
            >
              <SelectTrigger
                id="user-sort-filter"
                className="w-[160px] h-9 border-gray-300 bg-white"
                aria-labelledby="user-sort-filter-label"
              >
                <SelectValue placeholder="Sort" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Most Recent</SelectItem>
                <SelectItem value="oldest">Oldest</SelectItem>
                <SelectItem value="popular">Most Popular</SelectItem>
              </SelectContent>
            </Select>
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
              affiliationPrefsPending={affiliationPrefsPending}
              onReportQuestion={onReportQuestion}
              isSignedIn={isSignedIn || false}
              user={user}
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
  affiliationPrefsPending,
  onReportQuestion,
  isSignedIn: userIsSignedIn,
  user: currentUser
}: { 
  question: any;
  onDeleteQuestion: (questionId: string) => void;
  onDeleteAnswer: (answerId: string) => void;
  getPreference: (key: string, defaultValue?: string) => string;
  affiliationPrefsPending: boolean;
  onReportQuestion: (questionId: string, author: string, title: string, content: string) => void;
  isSignedIn: boolean;
  user: any;
}) {
  const reportReturnPath = usePathname() || '/discussions';
  const user = currentUser;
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



  const openViewDiscussion = () => {
    window.location.href = `/discussions/${question.id}`;
  };

  return (
    <div
      className={cn(
        'rounded-lg border bg-white p-6 transition-colors hover:bg-gray-50/90',
        question.is_private ? 'border-purple-300' : 'border-gray-200',
        'cursor-pointer'
      )}
      onClick={openViewDiscussion}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="min-w-0 flex-1 pr-2">
          <div className="mb-2 flex items-center gap-2">
            <h4 className="text-lg font-semibold text-gray-900">{question.title}</h4>
          </div>
          <p className="mb-3 text-sm text-gray-500">
            Asked by <UserLevelBadge userId={question.user_id || (question.user as any)?.id} />
            {safeRender(cleanAuthorName(question.author) || question.user?.username || 'Anonymous')}
            <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(question, user, getPreference, affiliationPrefsPending)} />
            <span className="ml-2">• {formatTimeAgo(question.created_at ? new Date(question.created_at) : question.createdAt ? new Date(question.createdAt) : new Date())}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 pl-3">
          {/* Report button - visible to all signed-in users */}
          {userIsSignedIn && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const params = new URLSearchParams({
                    questionId: question.id,
                    username: question.author,
                    title: question.title || '',
                    content: question.content,
                    type: 'question',
                    returnTo: reportReturnPath,
                  });

                  window.location.href = `/report?${params.toString()}`;
                }}
                className={cn('shrink-0 rounded-md p-2 transition-colors', iconActionMuted)}
                aria-label="Report question"
              >
                <Flag size={16} />
              </button>
          )}
          
          {/* Delete button - only visible to question owner */}
          {(() => {
            if (!userIsSignedIn || !user) {
              return false;
            }
            
            const possibleAuthorNames = [
              user?.username,
              user?.firstName,
              user?.emailAddresses?.[0]?.emailAddress?.split('@')[0]
            ].filter(Boolean);
            
            const cleanQuestionAuthor = cleanAuthorName(question.author);
            const questionUserId = question.user_id || question.userId;
            
            const canDelete = (
              questionUserId === user?.id ||
              possibleAuthorNames.some(name => 
                cleanQuestionAuthor && name && cleanQuestionAuthor.toLowerCase() === name.toLowerCase()
              )
            );
            
            return canDelete;
          })() && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteQuestion(question.id);
              }}
              className={cn('shrink-0 rounded-md p-2 transition-colors', iconActionMuted)}
              aria-label="Delete question"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
      
      
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center space-x-4 text-sm">
          <div onClick={(e) => e.stopPropagation()}>
            <UserQuestionVoteButtons
              questionId={question.id}
              initialUpvotes={questionVotes.upvotes}
              initialDownvotes={questionVotes.downvotes}
              onVoteUpdate={(newCounts) => setQuestionVotes(newCounts)}
              onVoteQuestion={handleVoteQuestion}
            />
          </div>
          <span className="text-gray-500">• {answerCount} replies</span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openViewDiscussion();
          }}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white transition-colors hover:bg-blue-700"
        >
          View Discussion →
        </button>
      </div>

    </div>
  );
}

function CommentVoteButtons({ commentId, initialUpvotes, initialDownvotes, onVoteUpdate }: { commentId: string, initialUpvotes: number, initialDownvotes: number, onVoteUpdate: (newCounts: { upvotes: number, downvotes: number }) => void }) {
  const { upvotes, downvotes, userVote, applyVote } = useCommentVote(commentId, initialUpvotes, initialDownvotes);
  const { isSignedIn } = useAuthSafe();
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);

  const handleVoteClick = async (value: 1 | -1) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    setFlash(value === 1 ? 'up' : 'down');
    setTimeout(() => setFlash(null), 200);

    const result = await applyVote(value);
    if (result) {
      onVoteUpdate(result);
    }
  };

  const isUpvoted = userVote === 1;
  const isDownvoted = userVote === -1;
  
  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          onClick={() => handleVoteClick(1)}
          animate={{ 
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.1 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isUpvoted ? 'text-green-600 dark:text-green-500' : 'text-gray-600 hover:text-green-600 dark:text-muted-foreground dark:hover:text-green-500'}`}
        >
          <VoteUpIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{upvotes}</span>
        </motion.button>
        <motion.button
          type="button"
          onClick={() => handleVoteClick(-1)}
          animate={{ 
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.1 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isDownvoted ? 'text-red-600 dark:text-red-500' : 'text-gray-600 hover:text-red-600 dark:text-muted-foreground dark:hover:text-red-500'}`}
        >
          <VoteDownIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{downvotes}</span>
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

// COMPLETELY REWORKED: Simple, self-contained voting component for user discussions
// This bypasses the global context and directly manages voting to prevent duplicates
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
  const { isSignedIn, getToken, isLoaded } = useAuthSafe();
  const { user } = useUserSafe();
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  
  // Local state - completely independent from global context
  const [upvotes, setUpvotes] = useState(initialUpvotes || 0);
  const [downvotes, setDownvotes] = useState(initialDownvotes || 0);
  const [isVoting, setIsVoting] = useState(false);
  const [userVote, setUserVote] = useState<1 | -1 | null>(null);
  
  // CRITICAL: Lock mechanism - prevents ANY voting while a vote is in progress
  const voteLockRef = useRef(false);
  const lastVoteTimeRef = useRef(0);
  const currentVoteRequestRef = useRef<Promise<any> | null>(null);
  
  // Persisted highlight: rehydrate from API after refresh (same endpoint shape as GET elsewhere)
  useEffect(() => {
    if (!isLoaded || !questionId) return;

    if (!isSignedIn) {
      setUserVote(null);
      setUpvotes(initialUpvotes || 0);
      setDownvotes(initialDownvotes || 0);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const userId = generateApiUserId(user?.id, isSignedIn);
        if (!userId) return;

        const token = await getToken();
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(
          `/api/discussions/user-questions/${questionId}/vote?userId=${encodeURIComponent(userId)}&t=${Date.now()}`,
          { headers, cache: 'no-store' }
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled) return;

        if (typeof data.upvotes === 'number') setUpvotes(data.upvotes);
        if (typeof data.downvotes === 'number') setDownvotes(data.downvotes);
        if (data.userVote === 'upvote') setUserVote(1);
        else if (data.userVote === 'downvote') setUserVote(-1);
        else setUserVote(null);
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, questionId, user?.id, getToken, initialUpvotes, initialDownvotes]);

  // Sync list props when not signed in or when server hydrate is not used
  useEffect(() => {
    if (isSignedIn) return;
    if (!isVoting && !voteLockRef.current) {
      setUpvotes(initialUpvotes || 0);
      setDownvotes(initialDownvotes || 0);
    }
  }, [initialUpvotes, initialDownvotes, isVoting, isSignedIn]);

  // Direct API call - bypasses all context and hooks
  const handleVoteClick = async (value: 1 | -1) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    // CRITICAL: Multiple layers of protection
    // 1. Check if already voting
    if (voteLockRef.current || isVoting) {
      return;
    }

    // 2. Check if there's a pending request
    if (currentVoteRequestRef.current) {
      return;
    }

    voteLockRef.current = true;
    setIsVoting(true);
    lastVoteTimeRef.current = Date.now();

    setFlash(value === 1 ? 'up' : 'down');
    setTimeout(() => setFlash(null), 200);

    const prevUserVote = userVote;
    const prevUpvotes = upvotes;
    const prevDownvotes = downvotes;

    let newUpvotes = prevUpvotes;
    let newDownvotes = prevDownvotes;
    let nextUserVote: 1 | -1 | null = prevUserVote;

    if (prevUserVote === value) {
      nextUserVote = null;
      if (value === 1) newUpvotes = Math.max(0, prevUpvotes - 1);
      else newDownvotes = Math.max(0, prevDownvotes - 1);
    } else if (value === 1) {
      nextUserVote = 1;
      newUpvotes = prevUpvotes + 1;
      if (prevUserVote === -1) newDownvotes = Math.max(0, prevDownvotes - 1);
    } else {
      nextUserVote = -1;
      newDownvotes = prevDownvotes + 1;
      if (prevUserVote === 1) newUpvotes = Math.max(0, prevUpvotes - 1);
    }

    setUserVote(nextUserVote);
    setUpvotes(newUpvotes);
    setDownvotes(newDownvotes);
    onVoteUpdate({ upvotes: newUpvotes, downvotes: newDownvotes });

    // Make API call
    try {
      const userId = generateApiUserId(user?.id, isSignedIn);
      const token = await getToken();
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Create the request promise and store it
      const votePromise = fetch(`/api/discussions/user-questions/${questionId}/vote`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ value, userId }),
      });

      currentVoteRequestRef.current = votePromise;

      const response = await votePromise;

      if (response.ok) {
        const data = await response.json();
        
        // Update with server response
        setUpvotes(data.upvotes || 0);
        setDownvotes(data.downvotes || 0);
        const uv = data.userVote;
        setUserVote(uv === 1 ? 1 : uv === -1 ? -1 : null);
        onVoteUpdate({ upvotes: data.upvotes || 0, downvotes: data.downvotes || 0 });
        
      } else {
        setUpvotes(prevUpvotes);
        setDownvotes(prevDownvotes);
        setUserVote(prevUserVote);
        onVoteUpdate({ upvotes: prevUpvotes, downvotes: prevDownvotes });
        
        const error = await response.json().catch(() => ({ error: 'Failed to vote' }));
        toast.error(error.error || 'Failed to vote', {
          duration: 3000,
          position: 'bottom-right',
        });
      }
    } catch (error) {
      setUpvotes(prevUpvotes);
      setDownvotes(prevDownvotes);
      setUserVote(prevUserVote);
      onVoteUpdate({ upvotes: prevUpvotes, downvotes: prevDownvotes });
      toast.error('Error voting on question', {
        duration: 3000,
        position: 'bottom-right',
      });
    } finally {
      currentVoteRequestRef.current = null;
      voteLockRef.current = false;
      setIsVoting(false);
    }
  };

  // TEMPORARY: Determine if vote is selected
  const isUpvoted = userVote === 1;
  const isDownvoted = userVote === -1;

  return (
    <>
      <div className="flex items-center gap-1">
        <motion.button
          type="button"
          onClick={() => handleVoteClick(1)}
          animate={{ 
            scale: flash === 'up' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isUpvoted ? 'text-green-600 dark:text-green-500' : 'text-gray-600 hover:text-green-600 dark:text-muted-foreground dark:hover:text-green-500'}`}
        >
          <VoteUpIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{upvotes}</span>
        </motion.button>
        <motion.button
          type="button"
          onClick={() => handleVoteClick(-1)}
          animate={{ 
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isDownvoted ? 'text-red-600 dark:text-red-500' : 'text-gray-600 hover:text-red-600 dark:text-muted-foreground dark:hover:text-red-500'}`}
        >
          <VoteDownIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{downvotes}</span>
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
  const { upvotes, downvotes, loading, handleVote, userVote } = useVote({ postId, initialUpvotes, initialDownvotes });
  const { isSignedIn } = useAuthSafe();
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [flash, setFlash] = useState<string>('');

  const handleVoteClick = async (value: 1 | -1) => {
    if (!isSignedIn) {
      setShowSignInPrompt(true);
      return;
    }

    setFlash(value === 1 ? 'up' : 'down');
    setTimeout(() => setFlash(''), 200);
    await handleVote(value);
  };

  const isUpvoted = userVote === 'upvote';
  const isDownvoted = userVote === 'downvote';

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
          transition={{ scale: { duration: 0.15 } }}
          className={`flex items-center gap-1 p-1 rounded transition-colors focus:outline-none cursor-pointer ${isUpvoted ? 'text-green-600' : 'text-gray-600 hover:text-green-600'}`}
        >
          <VoteUpIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{upvotes}</span>
        </motion.button>
        <motion.button
          type="button"
          disabled={loading}
          onClick={() => handleVoteClick(-1)}
          animate={{ 
            scale: flash === 'down' ? 1.1 : 1
          }}
          transition={{ scale: { duration: 0.15 } }}
          className={`flex items-center gap-1 p-1 rounded transition-colors focus:outline-none cursor-pointer ${isDownvoted ? 'text-red-600' : 'text-gray-600 hover:text-red-600'}`}
        >
          <VoteDownIcon className="w-3.5 h-3.5 shrink-0" />
          <span className="text-xs font-medium tabular-nums min-w-[1.25rem]">{downvotes}</span>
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
