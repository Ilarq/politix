'use client';

import { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { useParams, useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useUser } from '@clerk/nextjs';
import {
  ArrowLeft,
  MessageCircle,
  Reply,
  Flag,
  Trash2,
  ExternalLink,
  ArrowRight,
  UserX,
  X,
} from 'lucide-react';
import { PoliticalAffiliationBadge } from '@/components/ui/political-affiliation-badge';
import { ReferralBadge } from '@/components/ui/referral-badge';
import { UserLevelBadge } from '@/components/ui/user-level-badge';
import { UserReplyVoteButtons } from '@/components/ui/user-reply-vote-buttons';
import { formatTimeAgo, cn } from '@/lib/utils';
import { iconActionMuted } from '@/lib/icon-action-classes';
import { scrollIntoViewComfortably } from '@/lib/scroll-into-view';
import { handleTextareaEnterSubmit, isPlainEnter } from '@/lib/keyboard-submit';
import { submitButtonClassName } from '@/components/ui/button';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { getCommentPoliticalAffiliation } from '@/lib/comment-political-affiliation';
import { SocialShareCompact } from '@/components/ui/social-share';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import toast from 'react-hot-toast';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { RepliedToAttribution } from '@/components/discussion/replied-to-attribution';
import { DiscussionAuthorAvatar } from '@/components/discussion/discussion-author-avatar';
import {
  discussionMainReplyComposerClass,
  discussionReplyComposerClass,
  discussionReplyTextareaClass,
  discussionReplyFormActionsClass,
  discussionReplyCancelButtonClass,
  discussionReplyThreadRowClass,
} from '@/components/discussion/discussion-reply-ui';

/** Minimal column width so nested thread lines stack tightly. */
const threadCollapseLineButtonClass =
  'group flex min-h-[2rem] w-5 shrink-0 cursor-pointer items-stretch justify-center bg-transparent py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500';

/** Single vertical bar inside the narrow column. */
const threadCollapseLineStrokeClass =
  'w-0.5 shrink-0 self-stretch rounded-sm bg-gray-300 transition-colors group-hover:bg-gray-600 dark:bg-gray-600 dark:group-hover:bg-gray-400';

const extractAuthorName = (author?: string | null) => {
  if (!author) return 'Anonymous';
  const name = author.split('|')[0]?.trim();
  return name && name.length > 0 ? name : 'Anonymous';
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
  /** Merged article comments use `home` IDs (comments table); discussion replies use `user_discussion_replies`. */
  source?: 'discussion' | 'home';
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
  const searchParams = useSearchParams();
  const { user, isSignedIn } = useUser();
  const { getPreference, affiliationPrefsPending } = useUserPreferences();
  const discussionId = params.discussionId as string;
  const pathname = usePathname() || `/discussions/${discussionId}`;

  // Get userId from URL query params as fallback
  const urlUserId = searchParams.get('userId');
  // Get code from URL query params for private discussions
  const urlCode = searchParams.get('code');

  const [discussion, setDiscussion] = useState<Discussion | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [error, setError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [activeTab, setActiveTab] = useState<'replies' | 'members'>('replies');
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ isOpen: boolean; replyId: string | null }>({ isOpen: false, replyId: null });
  const [isDeleting, setIsDeleting] = useState(false);
  const [kickConfirmation, setKickConfirmation] = useState<{ isOpen: boolean; memberUserId: string | null; memberUsername: string | null }>({ isOpen: false, memberUserId: null, memberUsername: null });
  const [isKicking, setIsKicking] = useState(false);
  const [replyTextboxes, setReplyTextboxes] = useState<{ [commentId: string]: string }>({});
  const [articleUrl, setArticleUrl] = useState<string | null>(null);
  const [guestJoinModal, setGuestJoinModal] = useState<{ isOpen: boolean; code: string | null }>({ isOpen: false, code: null });
  const [guestUsername, setGuestUsername] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [hasAttemptedAutoJoin, setHasAttemptedAutoJoin] = useState(false);
  const isShowingModalRef = useRef(false);
  const hasInitiatedLoadWithCodeRef = useRef(false);
  const hasAttemptedArticleUrlFetchRef = useRef<string | null>(null);
  const hasHandled403Ref = useRef(false);

  /** Reply/comment ids whose child threads are collapsed (parent row stays visible). */
  const [collapsedThreadIds, setCollapsedThreadIds] = useState<Record<string, boolean>>({});
  const pendingThreadScrollRef = useRef<string | null>(null);

  // Reset collapse state when switching to a different discussion.
  // Otherwise nested threads can remain hidden after navigating between discussions.
  useEffect(() => {
    setCollapsedThreadIds({});
  }, [discussionId]);

  const toggleThreadCollapse = (parentId: string) => {
    pendingThreadScrollRef.current = parentId;
    setCollapsedThreadIds((prev) => ({
      ...prev,
      [parentId]: !prev[parentId],
    }));
  };

  useLayoutEffect(() => {
    const id = pendingThreadScrollRef.current;
    if (!id) return;
    pendingThreadScrollRef.current = null;
    const el = document.querySelector(
      `[data-thread-block-id="${CSS.escape(id)}"]`
    ) as HTMLElement | null;
    scrollIntoViewComfortably(el, { delayMs: 100, block: 'nearest' });
  }, [collapsedThreadIds]);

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

  // Load discussion details first - wait for user to be available if signed in
  useEffect(() => {
    // Don't reload if guest modal is open or we're showing it (prevents infinite loop)
    if (guestJoinModal.isOpen || isShowingModalRef.current) {
      return;
    }
    
    // Check if there's a code in URL
    const currentUrlCode = typeof window !== 'undefined' 
      ? new URLSearchParams(window.location.search).get('code')
      : urlCode;
    
    // If we have a code and have attempted join, don't reload (wait for user to complete join)
    if (currentUrlCode && hasAttemptedAutoJoin) {
      return;
    }
    
    // If we have a code but haven't attempted join yet, and we're not signed in,
    // only allow ONE load attempt to trigger the 403 handler
    if (currentUrlCode && !hasAttemptedAutoJoin && !isSignedIn) {
      if (hasInitiatedLoadWithCodeRef.current) {
        // Already initiated a load with code, don't load again
        return;
      }
      // Mark that we've initiated a load with code
      hasInitiatedLoadWithCodeRef.current = true;
    }
    
    if (discussionId) {
      // Only reset auto-join attempt flag when discussion ID changes AND there's no code
      if (!currentUrlCode) {
        setHasAttemptedAutoJoin(false);
        hasInitiatedLoadWithCodeRef.current = false;
      }
      
      // If we have userId from URL, we can load immediately
      // Otherwise, if user is signed in, wait a bit for user to load
      if (urlUserId) {
        // We have userId from URL, load immediately
        loadDiscussion();
      } else if (isSignedIn && !user?.id) {
        // User is signed in but not loaded yet, wait a bit
        const timeout = setTimeout(() => {
          if (user?.id) {
            loadDiscussion();
          } else {
            // Still no user, try loading anyway (might work with auth token)
            loadDiscussion();
          }
        }, 500);
        return () => clearTimeout(timeout);
      } else {
        loadDiscussion();
      }
    }
  }, [discussionId, user?.id, isSignedIn, urlUserId, guestJoinModal.isOpen, hasAttemptedAutoJoin]); // Reload when user loads, auth state changes, or URL userId changes

  // Load replies after discussion is loaded
  useEffect(() => {
    if (discussionId && discussion) {
      loadReplies();
      
      // Load members if this is a private discussion
      if ((discussion as any).is_private) {
        loadMembers();
      }
    }
  }, [discussionId, discussion]);

  // Load members for private discussions
  const loadMembers = async () => {
    if (!discussionId) return;
    
    try {
      setLoadingMembers(true);
      let effectiveUserId = user?.id || urlUserId;
      
      // Check if this is a guest user
      if (typeof window !== 'undefined' && !effectiveUserId) {
        const guestInfoKey = `guest_${discussionId}`;
        const guestInfoStr = localStorage.getItem(guestInfoKey);
        if (guestInfoStr) {
          try {
            const guestInfo = JSON.parse(guestInfoStr);
            if (guestInfo.guestUserId) {
              effectiveUserId = guestInfo.guestUserId;
            }
          } catch (e) {
            // Invalid guest info, continue to normal flow
          }
        }
      }
      
      const userIdParam = effectiveUserId ? `&userId=${encodeURIComponent(effectiveUserId)}` : '';
      const response = await fetch(`/api/discussions/private/members?discussionId=${discussionId}${userIdParam}`);
      
      if (response.ok) {
        const data = await response.json();
        setMembers(data.members || []);
      } else {
        // If not authorized or not private, just set empty members
        setMembers([]);
      }
    } catch (error) {
      console.error('Error loading members:', error);
      setMembers([]);
    } finally {
      setLoadingMembers(false);
    }
  };

  // Pre-fetch article URL when discussion loads (to avoid delay on button click)
  useEffect(() => {
    if (!discussion) {
      // Reset ref when discussion is cleared
      hasAttemptedArticleUrlFetchRef.current = null;
      setArticleUrl(null);
      return;
    }
    
    // Check if discussion already has articleUrl stored
    if ((discussion as any).articleUrl && (discussion as any).articleUrl.startsWith('http')) {
      setArticleUrl((discussion as any).articleUrl);
      hasAttemptedArticleUrlFetchRef.current = discussion.id;
      return;
    }
    
    // Check if we've already attempted to fetch for this discussion
    const currentDiscussionId = discussion.id;
    if (hasAttemptedArticleUrlFetchRef.current === currentDiscussionId) {
      return; // Already attempted, don't try again
    }
    
    // Reset ref if discussion ID changed
    if (hasAttemptedArticleUrlFetchRef.current && hasAttemptedArticleUrlFetchRef.current !== currentDiscussionId) {
      hasAttemptedArticleUrlFetchRef.current = null;
    }
    
    if (discussion.articleId || discussion.article_id) {
      // Mark that we're attempting to fetch for this discussion
      hasAttemptedArticleUrlFetchRef.current = currentDiscussionId;
      
      const fetchArticleUrl = async () => {
        try {
          // Get article ID from either field, prioritizing articleId
          let rawArticleId = discussion.articleId || discussion.article_id;
          
          console.log('Fetching article URL for articleId:', rawArticleId);
          
          // Try multiple strategies to get the article URL
          let articleUrlFound: string | null = null;
          
          // Strategy 1: Try fetching from /api/posts with original ID
          if (rawArticleId) {
            const articleTitle = encodeURIComponent(discussion.title || '');
            const titleParam = articleTitle ? `?title=${articleTitle}` : '';
            
            try {
              const articleResponse = await fetch(`/api/posts/${encodeURIComponent(rawArticleId)}${titleParam}`);
              
              if (articleResponse.ok) {
                const articleData = await articleResponse.json();
                const url = articleData.url || articleData.newsUrl;
                
                if (url && url.startsWith('http')) {
                  articleUrlFound = url;
                  console.log('Found article URL from /api/posts:', url);
                }
              }
            } catch (error) {
              console.error('Error fetching from /api/posts:', error);
            }
          }
          
          // Strategy 2: If that failed, try cleaning the ID (less aggressive cleaning)
          if (!articleUrlFound && rawArticleId) {
            // Only split on special characters that are clearly separators, preserve the main ID
            let cleanedId = String(rawArticleId)
              .split(/[▸|•]+/)[0]  // Split on special separator characters only
              .trim();
            
            // Don't remove all non-word chars, just clean whitespace
            cleanedId = cleanedId.replace(/\s+/g, '');
            
            if (cleanedId && cleanedId !== rawArticleId) {
              const articleTitle = encodeURIComponent(discussion.title || '');
              const titleParam = articleTitle ? `?title=${articleTitle}` : '';
              
              try {
                const articleResponse = await fetch(`/api/posts/${encodeURIComponent(cleanedId)}${titleParam}`);
                
                if (articleResponse.ok) {
                  const articleData = await articleResponse.json();
                  const url = articleData.url || articleData.newsUrl;
                  
                  if (url && url.startsWith('http')) {
                    articleUrlFound = url;
                    console.log('Found article URL with cleaned ID:', url);
                  }
                }
              } catch (error) {
                console.error('Error fetching with cleaned ID:', error);
              }
            }
          }
          
          // Strategy 3: Try searching news cache for the article
          if (!articleUrlFound && rawArticleId) {
            try {
              const newsCacheResponse = await fetch('/api/news-cache/cached');
              if (newsCacheResponse.ok) {
                const newsData = await newsCacheResponse.json();
                const articles = newsData.data?.articles || newsData.articles || [];
                
                // Try to find article by ID
                const foundArticle = articles.find((a: any) => 
                  a.id === rawArticleId || 
                  a.id === String(rawArticleId).split(/[▸|•]+/)[0].trim()
                );
                
                if (foundArticle && foundArticle.url && foundArticle.url.startsWith('http')) {
                  articleUrlFound = foundArticle.url;
                  console.log('Found article URL from news cache:', articleUrlFound);
                }
              }
            } catch (error) {
              console.error('Error searching news cache:', error);
            }
          }
          
          // Note: Removed Strategy 4 (search API) - it's incorrect to use search API to find articles by ID
          // The search API is for keyword searches, not article ID lookups
          
          if (articleUrlFound) {
            setArticleUrl(articleUrlFound);
          } else {
            console.warn('Could not find article URL for articleId:', rawArticleId);
            // Reset the ref so we can try again if discussion changes
            hasAttemptedArticleUrlFetchRef.current = null;
          }
        } catch (error) {
          console.error('Error pre-fetching article URL:', error);
          // Reset the ref on error so we can try again if discussion changes
          hasAttemptedArticleUrlFetchRef.current = null;
        }
      };
      
      fetchArticleUrl();
    } else {
      // No articleId, reset the ref
      hasAttemptedArticleUrlFetchRef.current = null;
    }
  }, [discussion?.id, discussion?.articleId, discussion?.article_id]); // Only depend on specific fields, not entire discussion object

  const loadDiscussion = async (retryCount = 0) => {
    try {
      setLoading(true);
      // Include userId as query parameter for fallback authentication
      // Check for guest user first, then use user?.id, then fallback to URL query param
      let effectiveUserId = user?.id || urlUserId;
      
      // Also check URL directly in case searchParams hasn't updated yet
      if (typeof window !== 'undefined' && !effectiveUserId) {
        const urlParams = new URLSearchParams(window.location.search);
        const urlUserIdParam = urlParams.get('userId');
        if (urlUserIdParam) {
          effectiveUserId = urlUserIdParam;
        }
      }
      
      // Check if this is a guest user (from localStorage)
      if (typeof window !== 'undefined' && !effectiveUserId) {
        const guestInfoKey = `guest_${discussionId}`;
        const guestInfoStr = localStorage.getItem(guestInfoKey);
        if (guestInfoStr) {
          try {
            const guestInfo = JSON.parse(guestInfoStr);
            if (guestInfo.guestUserId) {
              effectiveUserId = guestInfo.guestUserId;
            }
          } catch (e) {
            // Invalid guest info, continue to normal flow
          }
        }
      }
      
      const timestamp = Date.now();
      const userIdParam = effectiveUserId ? `&userId=${encodeURIComponent(effectiveUserId)}` : '';
      const url = `/api/discussions/user/${discussionId}?t=${timestamp}${userIdParam}`;
      const response = await fetch(url);
      
      if (response.ok) {
        const data = await response.json();
        if (data.discussion) {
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
        
        // If access denied (403), check for code in URL and trigger auto-join
        // Read code directly from URL to ensure we catch it
        const currentUrlCode = typeof window !== 'undefined' 
          ? new URLSearchParams(window.location.search).get('code')
          : urlCode;
        
        if (response.status === 403 && currentUrlCode && !hasAttemptedAutoJoin) {
          // Check if we already have guest info stored (user might have already joined)
          const guestInfoKey = `guest_${discussionId}`;
          const hasGuestInfo = typeof window !== 'undefined' && localStorage.getItem(guestInfoKey);
          
          if (!hasGuestInfo) {
            // Mark that we're handling the 403 to prevent useEffect from running
            hasHandled403Ref.current = true;
            isShowingModalRef.current = true;
            setHasAttemptedAutoJoin(true);
            setLoading(false);
            
            // Small delay to ensure UI is ready
            setTimeout(() => {
              // If signed in, auto-join immediately
              if (isSignedIn && user?.id) {
                handleAutoJoin(currentUrlCode, false, '');
              } else {
                // If not signed in, show guest username modal
                console.log('[Frontend] Opening guest join modal with code:', currentUrlCode);
                setGuestJoinModal({ isOpen: true, code: currentUrlCode });
              }
            }, 50);
            return;
          } else {
            // We have guest info but still got 403 - might be a stale guest session
            // Try reloading with the guest userId from localStorage
            const guestInfoStr = localStorage.getItem(guestInfoKey);
            if (guestInfoStr) {
              try {
                const guestInfo = JSON.parse(guestInfoStr);
                if (guestInfo.guestUserId) {
                  // Update URL with guest userId and retry
                  const newUrl = new URL(window.location.href);
                  newUrl.searchParams.set('userId', guestInfo.guestUserId);
                  newUrl.searchParams.set('guest', 'true');
                  // Remove code since we're using stored guest info
                  newUrl.searchParams.delete('code');
                  window.history.replaceState({}, '', newUrl.toString());
                  // Retry loading with updated URL - but prevent infinite loop
                  if (retryCount < 2) {
                    setTimeout(() => loadDiscussion(retryCount + 1), 100);
                  } else {
                    setError('Unable to access discussion. Please try joining again.');
                    setLoading(false);
                  }
                  return;
                }
              } catch (e) {
                // Invalid guest info, continue to error
              }
            }
          }
        }
        
        // If 403 but no code or already attempted, show error
        if (response.status === 403 && (!currentUrlCode || hasAttemptedAutoJoin)) {
          setError(errorData.error || 'You do not have access to this private discussion. Join with the 5-digit code to view it.');
          setLoading(false);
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

  const loadReplies = async (options?: { silent?: boolean }) => {
    const silent = options?.silent === true;
    try {
      if (!silent) {
        setLoadingReplies(true);
      }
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
      // BUT skip this for private discussions - they should be fresh chatrooms with no existing comments
      if ((discussion?.articleId || discussion?.article_id) && !(discussion as any)?.is_private) {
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
                  authorImageUrl: comment.authorImageUrl ?? null,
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
      if (!silent) {
        setLoadingReplies(false);
      }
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
      let username = 'Anonymous';
      
      // Check if this is a guest user first
      if (typeof window !== 'undefined') {
        const guestInfoKey = `guest_${discussionId}`;
        const guestInfoStr = localStorage.getItem(guestInfoKey);
        if (guestInfoStr) {
          try {
            const guestInfo = JSON.parse(guestInfoStr);
            if (guestInfo.guestUserId && guestInfo.guestUsername) {
              userId = guestInfo.guestUserId;
              username = guestInfo.guestUsername;
            }
          } catch (e) {
            // Invalid guest info, continue to normal flow
          }
        }
      }
      
      // If not a guest, check for authenticated user
      if (!userId && isSignedIn && user?.id) {
        userId = user.id;
        username = user?.username || user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'Anonymous';
      } else if (!userId && typeof window !== 'undefined') {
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
          username: username,
          politicalAffiliation: getPreference('politicalAffiliation', 'Not Affiliated'),
          userId: userId
        }),
      });

      if (response.ok) {
        const responseData = await response.json();
        const newReplyId = responseData.reply?.id;
        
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
        
        // Reload replies without full-page "Loading replies..." (scroll targets new item below)
        await loadReplies({ silent: true });
        
        // Scroll to the newly posted reply after a brief delay to ensure DOM is updated
        if (newReplyId) {
          setTimeout(() => {
            const replyElement = document.querySelector(`[data-reply-id="${newReplyId}"]`) as HTMLElement;
            if (replyElement) {
              replyElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, 150);
        }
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
    setReplyContent('');
    setReplyingTo(null);
    setReplyTextboxes(prev => {
      if (prev[commentId] !== undefined) {
        return prev;
      }
      return { ...prev, [commentId]: '' };
    });

    const focusReplyTextarea = () => {
      const textbox = document.getElementById(`reply-textbox-${commentId}`) as HTMLTextAreaElement | null;
      if (textbox) {
        textbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        textbox.focus();
      }
    };
    requestAnimationFrame(() => {
      focusReplyTextarea();
      setTimeout(focusReplyTextarea, 50);
      setTimeout(focusReplyTextarea, 200);
    });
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
        loadReplies({ silent: true });
        setDeleteConfirmation({ isOpen: false, replyId: null });
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to delete reply');
        setDeleteConfirmation({ isOpen: false, replyId: null });
      }
    } catch (error) {
      console.error('Error deleting reply:', error);
      setError('Failed to delete reply');
      setDeleteConfirmation({ isOpen: false, replyId: null });
    } finally {
      setIsDeleting(false);
    }
  };

  // Check if current user is the creator
  const isCreator = discussion && user?.id && (discussion as any).user_id === user.id;

  const handleKickMember = (memberUserId: string, memberUsername: string) => {
    setKickConfirmation({ isOpen: true, memberUserId, memberUsername });
  };

  const confirmKickMember = async () => {
    if (!kickConfirmation.memberUserId || !discussionId) return;
    
    setIsKicking(true);
    try {
      let effectiveUserId = user?.id || urlUserId;
      
      // Check if this is a guest user
      if (typeof window !== 'undefined' && !effectiveUserId) {
        const guestInfoKey = `guest_${discussionId}`;
        const guestInfoStr = localStorage.getItem(guestInfoKey);
        if (guestInfoStr) {
          try {
            const guestInfo = JSON.parse(guestInfoStr);
            if (guestInfo.guestUserId) {
              effectiveUserId = guestInfo.guestUserId;
            }
          } catch (e) {
            // Invalid guest info, continue to normal flow
          }
        }
      }

      const response = await fetch('/api/discussions/private/kick', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          discussionId,
          memberUserId: kickConfirmation.memberUserId,
          userId: effectiveUserId,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(data.message || 'Member kicked successfully');
        // Reload members to show updated list
        loadMembers();
        setKickConfirmation({ isOpen: false, memberUserId: null, memberUsername: null });
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to kick member');
        setKickConfirmation({ isOpen: false, memberUserId: null, memberUsername: null });
      }
    } catch (error) {
      console.error('Error kicking member:', error);
      toast.error('Failed to kick member');
      setKickConfirmation({ isOpen: false, memberUserId: null, memberUsername: null });
    } finally {
      setIsKicking(false);
    }
  };

  const handleAutoJoin = async (code: string, isGuest: boolean, guestUsernameInput: string) => {
    if (!code || code.length !== 5) {
      toast.error('Invalid join code');
      return;
    }

    // If guest, validate username
    if (isGuest) {
      const { validateGuestUsername } = await import('@/lib/profanity-filter');
      const validation = validateGuestUsername(guestUsernameInput);
      if (!validation.isValid) {
        toast.error(validation.error || 'Invalid username');
        return;
      }
    }

    setIsJoining(true);
    try {
      const response = await fetch('/api/discussions/private/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          privateCode: code.trim(),
          userId: user?.id || null,
          isGuest: isGuest,
          guestUsername: isGuest ? guestUsernameInput.trim() : undefined,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // If guest, store the guest info in localStorage
        if (isGuest && data.guestUserId && data.guestUsername) {
          const guestInfo = {
            discussionId: data.discussion.id,
            guestUserId: data.guestUserId,
            guestUsername: data.guestUsername,
            joinedAt: new Date().toISOString(),
          };
          localStorage.setItem(`guest_${data.discussion.id}`, JSON.stringify(guestInfo));
          
          // Update URL to include guest userId for proper authentication
          const newUrl = new URL(window.location.href);
          newUrl.searchParams.set('userId', data.guestUserId);
          newUrl.searchParams.set('guest', 'true');
          // Remove the code parameter since we've already joined
          newUrl.searchParams.delete('code');
          window.history.replaceState({}, '', newUrl.toString());
        }
        
        toast.success(data.message || 'Successfully joined private discussion!');
        
        // Close guest modal if open
        setGuestJoinModal({ isOpen: false, code: null });
        setGuestUsername('');
        isShowingModalRef.current = false;
        hasHandled403Ref.current = false;
        
        // Small delay to ensure localStorage and URL are updated
        setTimeout(() => {
          // Reload the discussion with updated guest info
          setHasAttemptedAutoJoin(false);
          loadDiscussion();
        }, 100);
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to join private discussion');
      }
    } catch (error) {
      console.error('Error joining discussion:', error);
      toast.error('Error joining private discussion');
    } finally {
      setIsJoining(false);
    }
  };

  const handleGuestJoinSubmit = async () => {
    if (!guestJoinModal.code) return;
    await handleAutoJoin(guestJoinModal.code, true, guestUsername);
  };

  // Recursive function to render nested replies

  function renderCollapsibleThreadBlock(
    parentId: string,
    replies: any[],
    parentComment: any,
    depth: number,
    wrapperClassName?: string
  ) {
    const count = getTotalReplyCount(replies);
    const collapsed = collapsedThreadIds[parentId];
    return (
      <div
        data-thread-block-id={parentId}
        className={cn('mt-4 flex items-stretch gap-0', wrapperClassName)}
      >
        <button
          type="button"
          onClick={() => toggleThreadCollapse(parentId)}
          className={threadCollapseLineButtonClass}
          aria-expanded={!collapsed}
          title={collapsed ? 'Show replies' : 'Hide replies'}
        >
          <span className={threadCollapseLineStrokeClass} aria-hidden />
        </button>
        {!collapsed ? (
          <div className="min-w-0 flex-1 pl-0">{renderNestedReplies(replies, parentComment, depth)}</div>
        ) : (
          <button
            type="button"
            onClick={() => toggleThreadCollapse(parentId)}
            className="min-h-[2rem] py-1 pl-0 text-left text-sm text-gray-500 hover:text-gray-800 dark:text-muted-foreground dark:hover:text-foreground"
          >
            {count} {count === 1 ? 'reply' : 'replies'} hidden
          </button>
        )}
      </div>
    );
  }

  function renderNestedReplies(replies: any[], parentComment: any, depth: number = 1) {
    if (!replies || replies.length === 0) return null;

    if (depth > 10) {
      console.warn('Maximum nesting depth reached');
      return null;
    }

    return (
      <div className="mt-3 space-y-4">
        {replies.map((nestedReply: any, nestedReplyIndex: number) => {
          const nestedDisplayName = extractAuthorName(nestedReply.author || nestedReply.user?.username || 'Anonymous');

          const nestedAuthorUserId =
            nestedReply.userId ||
            (nestedReply as { user_id?: string }).user_id ||
            (nestedReply.user as { id?: string } | undefined)?.id;

          return (
            <div
              key={nestedReply.id || `nested-${nestedReplyIndex}`}
              data-reply-id={nestedReply.id}
              className={discussionReplyThreadRowClass}
            >
              <div className="flex items-start gap-1.5">
                <DiscussionAuthorAvatar
                  displayName={nestedDisplayName}
                  authorUserId={nestedAuthorUserId}
                  authorImageUrl={(nestedReply as { authorImageUrl?: string | null }).authorImageUrl}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="min-w-0 pr-1 text-sm font-semibold text-gray-700">
                        {nestedDisplayName}
                      </span>
                      <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(nestedReply, user, getPreference, affiliationPrefsPending)} />
                      <RepliedToAttribution
                        className="mr-2"
                        parentDisplayName={extractAuthorName(parentComment.author || parentComment.user?.username || 'Anonymous')}
                      />
                      <span className="text-xs text-gray-500">
                        {formatTimeAgo(new Date(nestedReply.createdAt))}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {isSignedIn && (
                        <button
                          type="button"
                          onClick={() => handleReplyClick(nestedReply.id)}
                          className="flex items-center text-sm text-blue-600 hover:text-blue-800"
                        >
                          <Reply className="mr-1 h-3 w-3" />
                          Reply
                        </button>
                      )}
                      {(() => {
                        let currentUserId = null;
                        if (isSignedIn && user?.id) {
                          currentUserId = user.id;
                        } else if (typeof window !== 'undefined') {
                          currentUserId = localStorage.getItem('anonymousId') || '';
                        }
                        const replyUserId = nestedReply.userId || (nestedReply as any).user_id || (nestedReply.user as any)?.id || '';
                        const canDelete = currentUserId && replyUserId && String(replyUserId) === String(currentUserId);
                        return canDelete ? (
                          <button
                            onClick={() => handleDeleteReply(nestedReply.id)}
                            className={cn('rounded p-1 transition-colors', iconActionMuted)}
                            aria-label="Delete reply"
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : null;
                      })()}
                      {isSignedIn && (
                        <button
                          onClick={() => {
                            const params = new URLSearchParams({
                              questionId: nestedReply.id,
                              username: nestedDisplayName,
                              content: nestedReply.content,
                              type: 'reply',
                              returnTo: pathname,
                            });
                            window.location.href = `/report?${params.toString()}`;
                          }}
                          className={cn('rounded p-1 transition-colors', iconActionMuted)}
                          aria-label="Report reply"
                        >
                          <Flag size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mb-4 whitespace-pre-wrap text-gray-700">{nestedReply.content}</div>
                  <div className="flex items-center gap-2">
                    <UserReplyVoteButtons
                      voteSource={nestedReply.source === 'home' ? 'home' : 'discussion'}
                      replyId={nestedReply.id}
                      initialUpvotes={nestedReply.upvotes || 0}
                      initialDownvotes={nestedReply.downvotes || 0}
                      onVoteUpdate={(newCounts) => {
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
                  {isSignedIn && replyTextboxes[nestedReply.id] !== undefined && (
                    <div className={cn('mt-4', discussionReplyComposerClass)}>
                      <form onSubmit={(e) => handleSubmitReply(e, nestedReply.id)}>
                        <textarea
                          id={`reply-textbox-${nestedReply.id}`}
                          value={replyTextboxes[nestedReply.id] || ''}
                          onChange={(e) => setReplyTextboxes(prev => ({ ...prev, [nestedReply.id]: e.target.value }))}
                          onKeyDown={(e) => handleTextareaEnterSubmit(e)}
                          placeholder={`Reply to ${nestedDisplayName}...`}
                          className={discussionReplyTextareaClass}
                          rows={3}
                          required
                        />
                        <div className={discussionReplyFormActionsClass}>
                          <button
                            type="button"
                            onClick={() => handleCancelNestedReply(nestedReply.id)}
                            className={discussionReplyCancelButtonClass}
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isSubmittingReply || !replyTextboxes[nestedReply.id]?.trim()}
                            className={cn(submitButtonClassName, 'px-4 py-2 text-sm h-auto min-h-9 rounded-lg')}
                          >
                            {isSubmittingReply ? 'Posting...' : 'Post Reply'}
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {nestedReply.replies &&
                    nestedReply.replies.length > 0 &&
                    renderCollapsibleThreadBlock(
                      nestedReply.id,
                      nestedReply.replies,
                      nestedReply,
                      depth + 1
                    )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (loading || !discussion) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner size="2xl" className="mx-auto mb-4" />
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
      <div className="w-full max-w-none px-4 py-8 sm:px-6 lg:px-8">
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
          <div className="flex items-center flex-wrap gap-2 text-sm text-gray-500 mb-4">
            <span>By</span>
            {(() => {
              const discussionType = String(discussion.type || '').toLowerCase();
              const isLinkedToArticle = Boolean(discussion.articleId || discussion.article_id);
              /** Level + affiliation only for standalone user discussions, not article-based threads. */
              const showUserPostHeaderBadges = discussionType === 'user' && !isLinkedToArticle;

              // Extract author name and affiliation from the author string
              let authorName = discussion.author || 'Anonymous';
              let politicalAffiliation: string | null = null;
              
              // Check if author contains pipe separator (format: "Username|Affiliation")
              if (authorName.includes('|')) {
                const parts = authorName.split('|');
                authorName = parts[0];
                politicalAffiliation = parts[1] || null;
              }
              
              // Also check if discussion has a separate politicalAffiliation field
              if (!politicalAffiliation && (discussion as any).politicalAffiliation) {
                politicalAffiliation = (discussion as any).politicalAffiliation;
              }
              
              const headerAffiliation =
                politicalAffiliation && politicalAffiliation !== 'none' && politicalAffiliation !== 'Not Affiliated'
                  ? politicalAffiliation
                  : getCommentPoliticalAffiliation(
                      { author: discussion.author, user: (discussion as any).user },
                      user,
                      getPreference,
                      affiliationPrefsPending
                    );

              return (
                <>
                  {showUserPostHeaderBadges && (
                    <DiscussionAuthorAvatar
                      displayName={authorName}
                      authorUserId={(discussion as any).user_id || (discussion as any).user?.id}
                      authorImageUrl={(discussion as { authorImageUrl?: string | null }).authorImageUrl}
                      size="sm"
                    />
                  )}
                  {showUserPostHeaderBadges && (
                    <UserLevelBadge userId={(discussion as any).user_id || (discussion as any).user?.id} />
                  )}
                  <span className="inline-flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-gray-700">{authorName}</span>
                    {showUserPostHeaderBadges && (
                      <PoliticalAffiliationBadge affiliation={headerAffiliation} />
                    )}
                  </span>
                </>
              );
            })()}
            <span className="mx-2">•</span>
            <span>{discussion.formattedDate || formatTimeAgo((discussion as any).created_at ? new Date((discussion as any).created_at) : discussion.createdAt ? new Date(discussion.createdAt) : new Date())}</span>
            <span className="mx-2">•</span>
            <span>{totalReplyCount} replies</span>
          </div>
        </div>

        {/* Discussion Content */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 mb-6">
          <p className="text-gray-700 leading-relaxed mb-4">
            {discussion.content?.replace(/^Discussion about:\s*/i, '') || discussion.content}
          </p>
          
          {/* Read Article and Share buttons */}
          <div className="flex items-center justify-between">
            {/* Read Article link - on the left */}
            {(discussion.articleId || discussion.article_id) && (
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  
                  // Immediately open if we have the URL pre-fetched
                  if (articleUrl) {
                    window.open(articleUrl, '_blank', 'noopener,noreferrer');
                    return;
                  }
                  
                  // If no pre-fetched URL, fetch it asynchronously but show immediate feedback
                  const fetchAndOpen = async () => {
                    try {
                      let rawArticleId = discussion.articleId || discussion.article_id;
                      if (!rawArticleId) {
                        console.error('No articleId found in discussion');
                        return;
                      }
                      
                      const articleTitle = encodeURIComponent(discussion.title || '');
                      const titleParam = articleTitle ? `?title=${articleTitle}` : '';
                      
                      // Try original ID first
                      let articleResponse = await fetch(`/api/posts/${encodeURIComponent(String(rawArticleId))}${titleParam}`);
                      
                      if (!articleResponse.ok && rawArticleId) {
                        // Try cleaned ID
                        const cleanedId = String(rawArticleId).split(/[▸|•]+/)[0].trim().replace(/\s+/g, '');
                        if (cleanedId && cleanedId !== rawArticleId) {
                          articleResponse = await fetch(`/api/posts/${encodeURIComponent(cleanedId)}${titleParam}`);
                        }
                      }
                      
                      if (articleResponse.ok) {
                        const articleData = await articleResponse.json();
                        const url = articleData.url || articleData.newsUrl;
                        
                        if (url && url.startsWith('http')) {
                          window.open(url, '_blank', 'noopener,noreferrer');
                          return;
                        }
                      }
                      
                      // Last resort: Try news cache
                      const newsCacheResponse = await fetch('/api/news-cache/cached');
                      if (newsCacheResponse.ok) {
                        const newsData = await newsCacheResponse.json();
                        const articles = newsData.data?.articles || newsData.articles || [];
                        const foundArticle = articles.find((a: any) => 
                          a.id === rawArticleId || 
                          a.id === String(rawArticleId).split(/[▸|•]+/)[0].trim()
                        );
                        
                        if (foundArticle && foundArticle.url && foundArticle.url.startsWith('http')) {
                          window.open(foundArticle.url, '_blank', 'noopener,noreferrer');
                          return;
                        }
                      }
                      
                      // Also try search API
                      const searchResponse = await fetch(`/api/search?q=${encodeURIComponent(rawArticleId)}`);
                      if (searchResponse.ok) {
                        const searchData = await searchResponse.json();
                        const results = searchData.results || [];
                        const foundArticle = results.find((a: any) => 
                          a.id === rawArticleId || 
                          a.id === String(rawArticleId).split(/[▸|•]+/)[0].trim()
                        );
                        
                        if (foundArticle && foundArticle.url && foundArticle.url.startsWith('http')) {
                          window.open(foundArticle.url, '_blank', 'noopener,noreferrer');
                          return;
                        }
                      }
                      
                      // Final fallback: Try one more time with the article title as search query
                      if (discussion.title) {
                        try {
                          const titleSearchResponse = await fetch(`/api/search?q=${encodeURIComponent(discussion.title)}&limit=5`);
                          if (titleSearchResponse.ok) {
                            const titleSearchData = await titleSearchResponse.json();
                            const titleResults = titleSearchData.results || [];
                            
                            // Try to find article by matching title
                            const foundByTitle = titleResults.find((a: any) => {
                              const articleTitleLower = (a.title || '').toLowerCase();
                              const discussionTitleLower = (discussion.title || '').toLowerCase();
                              return articleTitleLower.includes(discussionTitleLower) || 
                                     discussionTitleLower.includes(articleTitleLower);
                            });
                            
                            if (foundByTitle && foundByTitle.url && foundByTitle.url.startsWith('http')) {
                              window.open(foundByTitle.url, '_blank', 'noopener,noreferrer');
                              return;
                            }
                            
                            // If no exact match, try the first result
                            if (titleResults.length > 0 && titleResults[0].url && titleResults[0].url.startsWith('http')) {
                              window.open(titleResults[0].url, '_blank', 'noopener,noreferrer');
                              return;
                            }
                          }
                        } catch (titleError) {
                          console.error('Error searching by title:', titleError);
                        }
                      }
                      
                      // Last resort: Show error message instead of redirecting
                      alert('Unable to find the article URL. Please try searching for the article title.');
                    } catch (error) {
                      console.error('Error fetching article URL on click:', error);
                      // Show error instead of redirecting
                      alert('Error loading article. Please try again or search for the article.');
                    }
                  };
                  
                  // Start fetching immediately (don't await, but run in background)
                  fetchAndOpen();
                }}
                className="flex items-center gap-1.5 text-blue-600 hover:text-blue-800 hover:underline text-sm font-medium transition-colors cursor-pointer"
                type="button"
              >
                Read Article
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            
            {/* Share buttons - on the right */}
            <div className="flex items-center">
              <SocialShareCompact
                url={`/discussions/${discussion.id}${(discussion as any)?.private_code ? `?code=${(discussion as any).private_code}` : ''}`}
                title={discussion.title}
                description={discussion.content.substring(0, 100)}
              />
            </div>
          </div>
        </div>

        {/* Tabs for Replies and Members (Members only shown for private discussions) */}
        <div className="bg-white rounded-lg border border-gray-200">
          {/* Tab Navigation */}
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setActiveTab('replies')}
                className={`flex-1 px-6 py-4 text-sm font-medium transition-colors ${
                  activeTab === 'replies'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <MessageCircle className="w-5 h-5" />
                  <span>Replies ({totalReplyCount})</span>
                </div>
              </button>
              {(discussion as any)?.is_private && (
                <button
                  onClick={() => setActiveTab('members')}
                  className={`flex-1 px-6 py-4 text-sm font-medium transition-colors ${
                    activeTab === 'members'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center justify-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <span>Members ({members.length})</span>
                  </div>
                </button>
              )}
            </div>
          </div>

          {/* Tab Content */}
          <div className="p-6">
            {activeTab === 'replies' ? (
              <>
                {/* Reply Form - Only show if NOT replying to a specific comment */}
                {isSignedIn && !replyingTo && Object.keys(replyTextboxes).length === 0 && (
                  <div className={discussionMainReplyComposerClass}>
                    <form onSubmit={handleSubmitReply}>
                      <textarea
                        value={replyContent}
                        onChange={(e) => setReplyContent(e.target.value)}
                        onKeyDown={(e) => handleTextareaEnterSubmit(e)}
                        placeholder="Add a reply to this discussion..."
                        className={discussionReplyTextareaClass}
                        rows={4}
                      />
                      <div className="flex justify-end mt-3">
                        <button
                          type="submit"
                          disabled={isSubmittingReply || !replyContent.trim()}
                          className={cn(submitButtonClassName, 'px-6 py-2 h-auto min-h-10 rounded-lg')}
                        >
                          {isSubmittingReply ? 'Posting...' : 'Reply'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {/* Replies List */}
                {loadingReplies ? (
                  <div className="text-center py-12">
                    <LoadingSpinner size="lg" className="mx-auto mb-4" />
                    <p className="text-gray-600">Loading replies...</p>
                  </div>
                ) : comments.length > 0 ? (
                  <div className="space-y-8">
                    {comments.map((comment, commentIndex) => {
                      const displayAuthorName = extractAuthorName(comment.author || comment.user?.username || 'Anonymous');
                      return (
                      <div
                        key={comment.id || `comment-${commentIndex}`}
                        data-reply-id={comment.id}
                        className="border-b border-gray-200 pb-8 last:border-b-0 last:pb-0"
                      >
                        <div className="flex items-start gap-1.5 mb-4">
                          <DiscussionAuthorAvatar
                            displayName={displayAuthorName}
                            authorUserId={comment.userId || (comment as { user_id?: string }).user_id}
                            authorImageUrl={(comment as { authorImageUrl?: string | null }).authorImageUrl}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="font-medium text-gray-900">{displayAuthorName}</span>
                              <PoliticalAffiliationBadge affiliation={getCommentPoliticalAffiliation(comment, user, getPreference, affiliationPrefsPending)} />
                              <span className="text-sm text-gray-500">
                                {formatTimeAgo(new Date(comment.createdAt))}
                              </span>
                            </div>
                            <p className="text-gray-700 mb-4">{comment.content}</p>
                            <div className="flex items-center gap-4">
                              <UserReplyVoteButtons
                                voteSource={comment.source === 'home' ? 'home' : 'discussion'}
                                replyId={comment.id}
                                initialUpvotes={comment.upvotes || 0}
                                initialDownvotes={comment.downvotes || 0}
                                onVoteUpdate={(newCounts) => {
                                  setComments(prev => prev.map(c => 
                                    c.id === comment.id 
                                      ? { ...c, upvotes: newCounts.upvotes, downvotes: newCounts.downvotes }
                                      : c
                                  ));
                                }}
                              />
                              {isSignedIn && (
                                <button
                                  type="button"
                                  onClick={() => handleReplyClick(comment.id)}
                                  className="flex items-center gap-1 text-sm text-gray-600 hover:text-blue-600 transition-colors"
                                >
                                  <Reply className="w-4 h-4" />
                                  Reply
                                </button>
                              )}
                              {isSignedIn && (comment.userId === user?.id || (comment as any).user_id === user?.id) && (
                                <button
                                  onClick={() => setDeleteConfirmation({ isOpen: true, replyId: comment.id })}
                                  className="flex items-center gap-1 text-sm text-red-600 hover:text-red-700 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  Delete
                                </button>
                              )}
                            </div>
                            {/* Reply textbox for this comment */}
                            {replyTextboxes[comment.id] !== undefined && (
                              <div className={cn('mt-4', discussionReplyComposerClass)}>
                                <form onSubmit={(e) => handleSubmitReply(e, comment.id)}>
                                  <textarea
                                    id={`reply-textbox-${comment.id}`}
                                    value={replyTextboxes[comment.id] || ''}
                                    onChange={(e) => setReplyTextboxes({ ...replyTextboxes, [comment.id]: e.target.value })}
                                    onKeyDown={(e) => handleTextareaEnterSubmit(e)}
                                    placeholder={`Reply to ${displayAuthorName}...`}
                                    className={discussionReplyTextareaClass}
                                    rows={3}
                                  />
                                  <div className={discussionReplyFormActionsClass}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newTextboxes = { ...replyTextboxes };
                                        delete newTextboxes[comment.id];
                                        setReplyTextboxes(newTextboxes);
                                        setReplyingTo(null);
                                      }}
                                      className={discussionReplyCancelButtonClass}
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isSubmittingReply || !replyTextboxes[comment.id]?.trim()}
                                      className={cn(submitButtonClassName, 'px-4 py-2 text-sm h-auto min-h-9 rounded-lg')}
                                    >
                                      {isSubmittingReply ? 'Posting...' : 'Post Reply'}
                                    </button>
                                  </div>
                                </form>
                              </div>
                            )}
                            {/* Nested Replies — click the thread line (or label) to collapse / expand */}
                            {comment.replies &&
                              comment.replies.length > 0 &&
                              renderCollapsibleThreadBlock(comment.id, comment.replies, comment, 1)}
                          </div>
                        </div>
                      </div>
                    )})}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No replies yet. Be the first to reply!</p>
                  </div>
                )}
              </>
            ) : (
              /* Members Tab Content */
              <>
                {loadingMembers ? (
                  <div className="text-center py-8">
                    <LoadingSpinner size="md" className="mx-auto mb-2" />
                    <p className="text-gray-600">Loading members...</p>
                  </div>
                ) : members.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No members found</p>
                ) : (
                  <div className="space-y-3">
                    {members.map((member) => (
                      <div key={member.user_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
                            <span className="text-purple-600 font-semibold text-sm">
                              {member.username.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-gray-900">{member.username}</span>
                              {member.isCreator && (
                                <span className="px-2 py-0.5 text-xs font-medium bg-purple-100 text-purple-700 rounded-full">
                                  Creator
                                </span>
                              )}
                              <PoliticalAffiliationBadge affiliation={member.politicalAffiliation} />
                            </div>
                            {member.joined_at && (
                              <p className="text-xs text-gray-500 mt-0.5">
                                Joined {formatTimeAgo(new Date(member.joined_at))}
                              </p>
                            )}
                          </div>
                        </div>
                        {isCreator && !member.isCreator && (
                          <button
                            onClick={() => handleKickMember(member.user_id, member.username)}
                            className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                            title="Kick member"
                          >
                            <UserX className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Delete Reply */}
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

      {/* Confirmation Modal for Kick Member */}
      <ConfirmationModal
        isOpen={kickConfirmation.isOpen}
        onClose={() => setKickConfirmation({ isOpen: false, memberUserId: null, memberUsername: null })}
        onConfirm={confirmKickMember}
        title="Kick Member"
        message={`Are you sure you want to kick ${kickConfirmation.memberUsername || 'this member'} from the discussion? They will no longer be able to access this private discussion.`}
        confirmText="Kick Member"
        cancelText="Cancel"
        variant="danger"
        loading={isKicking}
      />

      {/* Guest Username Modal for Auto-Join */}
      {guestJoinModal.isOpen && (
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
            padding: 0
          }}
        >
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 relative border-l-4 border-purple-500">
            <button
              onClick={() => {
                setGuestJoinModal({ isOpen: false, code: null });
                setGuestUsername('');
                isShowingModalRef.current = false;
                hasHandled403Ref.current = false;
              }}
              className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
            
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0 text-purple-500">
                <MessageCircle className="w-6 h-6" />
              </div>
              
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  Join Private Discussion
                </h3>
                
                <p className="text-gray-600 mb-4">
                  You've been invited to join this private discussion! Enter a display name to continue.
                </p>

                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={guestUsername}
                    onChange={(e) => setGuestUsername(e.target.value)}
                    placeholder="Enter your display name (2-30 characters)"
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    maxLength={30}
                    onKeyDown={(e) => {
                      if (!isPlainEnter(e)) return;
                      e.preventDefault();
                      if (guestUsername.trim().length >= 2) {
                        handleGuestJoinSubmit();
                      }
                    }}
                    autoFocus
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    This name will be displayed with your contributions in this discussion.
                  </p>
                </div>
                
                <div className="flex space-x-3 justify-end">
                  <button
                    onClick={() => {
                      setGuestJoinModal({ isOpen: false, code: null });
                      setGuestUsername('');
                      isShowingModalRef.current = false;
                      hasHandled403Ref.current = false;
                    }}
                    disabled={isJoining}
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleGuestJoinSubmit}
                    disabled={isJoining || !guestUsername.trim() || guestUsername.trim().length < 2}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isJoining ? 'Joining...' : 'Join Discussion'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}

// ArticleVoteDisplay component removed - no voting on detail page