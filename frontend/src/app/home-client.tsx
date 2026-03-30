"use client";
import Link from 'next/link'
import { NewsFeed } from '@/components/news/news-feed'
import { SearchModal } from '@/components/ui/search'
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { Article } from '@/types/article';
import { useVote } from '@/hooks/use-vote';
import { useAuthSafe, useClerkSafe } from '@/hooks/use-auth-safe';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { SignupRedirect } from '@/components/auth/signup-redirect';
import toast from 'react-hot-toast';
import { Search, ExternalLink, Flame, Trophy, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { safeRender } from '@/lib/utils';
import { filterFeedArticles } from '@/lib/article-filters';
import { AnimatedSection } from '@/components/ui/animated-section';
import { useRouter } from 'next/navigation';

interface DebateMessage {
  id: string;
  content: string;
  position: 'good' | 'bad';
  username: string;
  timestamp: Date;
  votes: { good: number; bad: number };
}

function formatDateNoSeconds(dateString: string) {
  if (!dateString) return 'Unknown date';
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Unknown date';
  
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export default function Home() {
  const [newsArticles, setNewsArticles] = useState<Article[]>([]);
  const [latestNews, setLatestNews] = useState<Article[]>([]);
  const [hotTopic, setHotTopic] = useState<Article | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [approvalRating, setApprovalRating] = useState<{ approve: number; disapprove: number; percentage: number } | null>(null);
  const [approvalLoading, setApprovalLoading] = useState(true);
  const [approvalVoting, setApprovalVoting] = useState(false);
  const [userApprovalVote, setUserApprovalVote] = useState<number | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [platformStats, setPlatformStats] = useState<{
    activeUsers: number;
    totalDiscussions: number;
    totalComments: number;
    totalVotes: number;
    totalDebates: number;
    recentActivity: {
      newUsers: number;
      newComments: number;
      newVotes: number;
    };
    topUsers: Array<{ username: string; totalActivity: number }>;
    politicalDistribution: Array<{ affiliation: string; count: number }>;
    topCommenter: { username: string; commentCount: number } | null;
  } | null>(null);
  const [nextRefresh, setNextRefresh] = useState<Date | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [lastFetchTime, setLastFetchTime] = useState<string | null>(null);
  const [nextFetchTime, setNextFetchTime] = useState<string | null>(null);
  const [isUpdatingMetrics, setIsUpdatingMetrics] = useState(false);
  const [top3Articles, setTop3Articles] = useState<Article[]>([]);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [votingPhase, setVotingPhase] = useState<'top3' | 'debate'>('top3');
  const [userVotedFor, setUserVotedFor] = useState<string | null>(null);
  const [showDebatePopup, setShowDebatePopup] = useState(false);
  const [winningArticle, setWinningArticle] = useState<any>(null);
  const [livePollData, setLivePollData] = useState<{
    articles: Array<{
      id: string;
      title: string;
      votes: number;
      url: string;
      source: string;
      voters: Array<{ username: string; votedAt: string }>;
    }>;
    totalVoters: number;
  } | null>(null);
  
  const [showProfileNotification, setShowProfileNotification] = useState(false);
  const { isSignedIn, isLoaded, getToken, userId: clerkUserId } = useAuthSafe();
  const { session } = useClerkSafe();
  const { preferences, setPreference, getPreference, loading: preferencesLoading, affiliationPrefsPending } = useUserPreferences();
  const router = useRouter();

  // Ref to track the timer interval
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  /** Avoid full-screen news loading when refetching after we already have a feed (tab focus, interval). */
  const newsArticleCountRef = useRef(0);
  useEffect(() => {
    newsArticleCountRef.current = newsArticles.length;
  }, [newsArticles.length]);

  const getPreferenceRef = useRef(getPreference);
  getPreferenceRef.current = getPreference;
  const userVotedForRef = useRef(userVotedFor);
  userVotedForRef.current = userVotedFor;
  
  // State for timer display (separate from refresh logic)
  const [timerDisplay, setTimerDisplay] = useState<number | null>(null);

  // Fetch live poll data with voter information
  const fetchLivePollData = async () => {
    try {
      const response = await fetch('/api/vote/top3');
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const data = await response.json();
          // Transform the data to match the expected format
          const articles = data.articles || [];
          const transformedData = {
            articles: articles.map((article: any) => ({
              id: article.id,
              title: article.title,
              votes: article.upvotes || 0,
              url: article.url || '#',
              source: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown',
              voters: [] // We don't have voter info from top3 endpoint
            })),
            totalVoters: articles.reduce((sum: number, article: any) => sum + (article.upvotes || 0), 0)
          };
          setLivePollData(transformedData);
        } else {
        }
      }
    } catch (error) {
    }
  };

  // Check for referral code in URL and store it
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const refCode = urlParams.get('ref');
      if (refCode) {
        // Store referral code in localStorage (will be used when user signs up)
        localStorage.setItem('pendingReferralCode', refCode);
        // Clean up URL (optional - removes ?ref=... from URL)
        const newUrl = window.location.pathname;
        window.history.replaceState({}, '', newUrl);
      }
    }
  }, []);

  // Track referral when user signs up
  useEffect(() => {
    if (isSignedIn && isLoaded && clerkUserId) {
      const pendingRefCode = localStorage.getItem('pendingReferralCode');
      if (pendingRefCode) {
        // Track the referral
        fetch('/api/referrals/track', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ referralCode: pendingRefCode }),
        }).then(() => {
          // Clear the pending referral code
          localStorage.removeItem('pendingReferralCode');
        }).catch((error) => {
          // Silently fail - don't interrupt user flow
        });
      }
    }
  }, [isSignedIn, isLoaded, clerkUserId]);

  // Check if user is first-time and show profile notification
  useEffect(() => {
    // Wait for preferences to load before checking
    if (isSignedIn && isLoaded && clerkUserId && !preferencesLoading) {
      // Check if this specific user has dismissed the notification
      const userSpecificKey = `profileNotificationDismissed_${clerkUserId}`;
      const dismissed = getPreference(userSpecificKey);
      // Only show if not dismissed AND user doesn't have a political affiliation set
      const hasAffiliation =
        !affiliationPrefsPending &&
        getPreference('politicalAffiliation') &&
        getPreference('politicalAffiliation') !== 'Not Affiliated';
      if (dismissed !== 'true' && !hasAffiliation) {
        // Show notification for this specific user
        setShowProfileNotification(true);
      } else {
        setShowProfileNotification(false);
      }
    } else {
      setShowProfileNotification(false);
    }
  }, [isSignedIn, isLoaded, clerkUserId, preferences, preferencesLoading, affiliationPrefsPending, getPreference]);

  // Function to fetch news articles (to be reused)
  const fetchNewsArticles = useCallback(async (opts?: { forceRefresh?: boolean; silent?: boolean }) => {
    const silent = opts?.silent === true;
    const showNewsLoading = !silent && newsArticleCountRef.current === 0;
    if (showNewsLoading) {
      setNewsLoading(true);
    }
    setNewsError(null);
    
    try {
      // Server decides when to hit GNews; optional forceRefresh for manual refresh.
      // Prod: one refresh=true per tab session on non-silent fetches so we pull live GNews once.
      // Dev: always refresh on non-silent fetches so localhost isn’t stuck on old Supabase cache.
      let force = opts?.forceRefresh === true;
      if (!force && typeof window !== 'undefined' && !opts?.silent) {
        if (process.env.NODE_ENV === 'development') {
          force = true;
        } else {
          const key = 'politix-news-session-refresh';
          if (!sessionStorage.getItem(key)) {
            force = true;
            sessionStorage.setItem(key, '1');
          }
        }
      }
      const refreshParam = force ? 'refresh=true&' : '';
      const res = await fetch(`/api/news-cache/cached?${refreshParam}t=${Date.now()}`, {
        cache: 'no-store',
      });
      
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      
      const contentType = res.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const textContent = await res.text();
        throw new Error('Server returned non-JSON response');
      }
      
      const data = await res.json();
      
      // Store last fetch time and next fetch time for timer (global timestamps from database)
      if (data.lastFetchTime || data.lastUpdated) {
        setLastFetchTime(data.lastFetchTime || data.lastUpdated);
      }
      if (data.nextFetchTime || data.nextUpdate) {
        setNextFetchTime(data.nextFetchTime || data.nextUpdate);
      }
      
      // Handle the news API response format (exclude comment-thread placeholder rows)
      const articles = filterFeedArticles<Article>(data.data?.articles || data.articles || []);
      
      const sorted = articles.sort(
        (a: Article, b: Article) => {
          const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
          const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
          return dateB - dateA;
        }
      );
      
      // Replace with the server’s full list so updated headlines aren’t dropped when IDs match stale cache.
      setNewsArticles(sorted);
      
      setLatestNews(sorted.slice(0, 2)); // Show the 2 most recent
      
      // Check Supabase preferences for existing vote status (fallback)
      const storedVote = getPreferenceRef.current('userVotedFor', '');
      if (storedVote && !userVotedForRef.current) {
        setUserVotedFor(storedVote);
      }
      
      // Fetch these in parallel without blocking the UI
      Promise.all([
        getTop3Articles().catch(() => {}),
        checkUserVote().catch(() => {}),
        fetch('/api/vote/top3')
          .then(res => res.ok ? res.json() : null)
          .then(livePollDataResult => {
            if (livePollDataResult) {
              const articles = livePollDataResult.articles || [];
              const transformedData = {
                articles: articles.map((article: any) => ({
                  id: article.id,
                  title: article.title,
                  votes: article.upvotes || 0,
                  url: article.url || '#',
                  source: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown',
                  voters: []
                })),
                totalVoters: articles.reduce((sum: number, article: any) => sum + (article.upvotes || 0), 0)
              };
              setLivePollData(transformedData);
            }
          })
          .catch(() => {})
      ]).catch(() => {});
    } catch (err: any) {
      // Fallback to regular news API if comprehensive news fails
      try {
        const fallbackResponse = await fetch('/api/news', { cache: 'no-store' });
        if (fallbackResponse.ok) {
          const fallbackData = await fallbackResponse.json();
          const articles = filterFeedArticles<Article>(fallbackData.data?.articles || fallbackData.articles || []);
          
          const sorted = articles.sort(
            (a: Article, b: Article) => {
              const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
              const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
              return dateB - dateA;
            }
          );
          
          setNewsArticles(sorted);
          
          setLatestNews(sorted.slice(0, 2));
          
          // Fetch these in parallel without blocking
          Promise.all([
            getTop3Articles().catch(() => {}),
            checkUserVote().catch(() => {})
          ]).catch(() => {});
          
          // Store fetch times from fallback response too
          if (fallbackData.lastFetchTime || fallbackData.lastUpdated) {
            setLastFetchTime(fallbackData.lastFetchTime || fallbackData.lastUpdated);
          }
          if (fallbackData.nextFetchTime || fallbackData.nextUpdate) {
            setNextFetchTime(fallbackData.nextFetchTime || fallbackData.nextUpdate);
          }
          
          setNewsError(null); // Clear error since fallback worked
          return;
        }
      } catch (fallbackErr) {
        // Fallback also failed
      }
      
      // Only show error if we have no articles at all
      setNewsArticles(prevArticles => {
        if (prevArticles.length === 0) {
          setNewsError(err.message || 'Failed to fetch news');
        }
        return prevArticles; // Return unchanged
      });
    } finally {
      if (showNewsLoading) {
        setNewsLoading(false);
      }
    }
  }, []);

  // Initial fetch on component mount - prioritize news articles, fetch others in parallel
  useEffect(() => {
    // Fetch news articles first (most important)
    fetchNewsArticles();
    
    // Fetch other data in parallel without blocking news loading
    // Show loading only on initial fetch
    Promise.all([
      fetchLivePollData().catch(() => {}),
      fetchPlatformStats(true).catch(() => {}), // Show loading on initial fetch
      fetchApprovalRating(true).catch(() => {}), // Show loading on initial fetch
      fetchUserApprovalVote().catch(() => {})
    ]).catch(() => {});
  }, [fetchNewsArticles]);

  // Poll cached news so "Latest news" updates after the server refreshes the Supabase cache (was only on mount + 12h before)
  useEffect(() => {
    const id = setInterval(() => {
      fetchNewsArticles({ silent: true });
    }, 10 * 60 * 1000); // 10 minutes
    return () => clearInterval(id);
  }, [fetchNewsArticles]);

  // When returning to the tab, pick up newly cached headlines without a full reload
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) {
        fetchNewsArticles({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [fetchNewsArticles]);

  // Track approval rating loading state to prevent multiple simultaneous calls
  const approvalLoadingRef = useRef(false);
  
  // Fetch overall approval rating from all votes (smoothly, without flickering)
  const fetchApprovalRating = async (showLoading = false) => {
    // Prevent multiple simultaneous calls
    if (approvalLoadingRef.current) {
      return;
    }
    
    approvalLoadingRef.current = true;
    
    try {
      // Only show loading on initial fetch, not on refreshes; 0% is valid data.
      if (showLoading || approvalRating === null) {
        setApprovalLoading(true);
      }
      const response = await fetch('/api/vote/approval-rating');
      if (response.ok) {
        const data = await response.json();
        // Smoothly update without flicker
        setApprovalRating(prevRating => {
          // If we have existing data, merge smoothly
          if (prevRating?.percentage) {
            return {
              ...data.data,
            };
          }
          return data.data;
        });
      } else {
        // Only set default if we don't have existing data
        if (approvalRating === null) {
          setApprovalRating({ approve: 0, disapprove: 0, percentage: 0 });
        }
      }
    } catch (error) {
      // Only set default if we don't have existing data
        if (approvalRating === null) {
          setApprovalRating({ approve: 0, disapprove: 0, percentage: 0 });
        }
    } finally {
      setApprovalLoading(false);
      approvalLoadingRef.current = false;
    }
  };

  // Fetch user's current approval vote
  const fetchUserApprovalVote = async () => {
    try {
      // Wait for authentication to be fully loaded
      if (!isLoaded) {
        return;
      }

      const token = await session?.getToken();
      
      // Generate a consistent user ID
      let userId = null;
      if (isSignedIn && clerkUserId) {
        // For signed-in users, use the actual Clerk user ID
        userId = clerkUserId;
      } else if (typeof window !== 'undefined') {
        // For anonymous users, generate a consistent ID
        let anonymousId = getPreference('anonymousId', '');
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
          setPreference('anonymousId', anonymousId);
        }
        userId = anonymousId;
      }
      
      
      // Always pass userId in URL for consistency
      const url = userId ? `/api/vote/user-approval-vote?userId=${encodeURIComponent(userId)}` : '/api/vote/user-approval-vote';
      
      const response = await fetch(url, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        const vote = data.data?.vote;
        // Convert integer vote to numeric value for button highlighting
        if (vote === 1) {
          setUserApprovalVote(1);
        } else if (vote === -1) {
          setUserApprovalVote(-1);
        } else {
          setUserApprovalVote(null);
        }
      } else {
      }
    } catch (error) {
    }
  };

  // Get top 3 most upvoted articles
  const getTop3Articles = async () => {
    try {
      const response = await fetch('/api/vote/top3');
      if (response.ok) {
        const data = await response.json();
        const newArticles = data.articles || [];
        
        // Update refresh timer - set to 10 minutes from now
        const nextRefreshTime = new Date(Date.now() + 10 * 60 * 1000);
        setNextRefresh(nextRefreshTime);
        
        // Check if articles have changed
        const currentIds = top3Articles.map(a => a.id).sort();
        const newIds = newArticles.map((a: any) => a.id).sort();
        const articlesChanged = JSON.stringify(currentIds) !== JSON.stringify(newIds);
        
        if (articlesChanged && currentIds.length > 0) {
          // Reset voting state when articles change
          setUserVotedFor(null);
          setPreference('userVotedFor', '');
        }
        
        setTop3Articles(newArticles);
        setLastUpdated(new Date());
        
        // Reset the timer after successful refresh
        if (data.nextRefresh) {
          setNextRefresh(new Date(data.nextRefresh));
        }
        
        return newArticles;
      }
    } catch (error) {
    }
    return [];
  };

  // Check if user has voted for any article in current top 3
  const checkUserVote = async () => {
    if (!isSignedIn || top3Articles.length === 0) return;
    
    try {
      const token = await session?.getToken();
      const response = await fetch('/api/vote/user-vote-status', {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.votedFor && top3Articles.some(article => article.id === data.votedFor)) {
          setUserVotedFor(data.votedFor);
        }
      }
    } catch (error) {
    }
  };

  // Fetch platform statistics (smoothly, without flickering)
  const fetchPlatformStats = async (showLoading = false) => {
    try {
      // Only show loading indicator on initial load, not on refreshes
      if (showLoading) {
        setIsUpdatingMetrics(true);
      }
      const response = await fetch('/api/stats/platform');
      if (response.ok) {
        const data = await response.json();
        // Smoothly transition to new data without flicker
        setPlatformStats(prevStats => {
          // If we have existing stats, merge smoothly
          if (prevStats) {
            return {
              ...data,
              // Preserve existing data structure to prevent flicker
            };
          }
          return data;
        });
        setLastUpdated(new Date());
      } else {
        // Only set defaults if we don't have existing stats
        if (!platformStats) {
          setPlatformStats({
            activeUsers: 0,
            totalDiscussions: 0,
            totalComments: 0,
            totalVotes: 0,
            totalDebates: 0,
            recentActivity: {
              newUsers: 0,
              newComments: 0,
              newVotes: 0,
            },
            topUsers: [],
            politicalDistribution: [],
            topCommenter: null,
          });
        }
      }
    } catch (error) {
      // Only set defaults if we don't have existing stats
      if (!platformStats) {
        setPlatformStats({
          activeUsers: 0,
          totalDiscussions: 0,
          totalComments: 0,
          totalVotes: 0,
          totalDebates: 0,
          recentActivity: {
            newUsers: 0,
            newComments: 0,
            newVotes: 0,
          },
          topUsers: [],
          politicalDistribution: [],
          topCommenter: null,
        });
      }
    } finally {
      if (showLoading) {
        setIsUpdatingMetrics(false);
      }
    }
  };

  // Vote for an article in top 3 selection
  const voteForArticle = async (articleId: string) => {
    
    if (!isSignedIn) {
      toast.error('Please sign in to vote');
      return;
    }

    // Check if user has already voted
    if (userVotedFor) {
      toast.error('You can only vote for one article!');
      return;
    }

    try {
      const token = await session?.getToken();
      
      const response = await fetch('/api/vote/top3-vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ articleId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to vote');
      }

      // Mark this article as voted for
      setUserVotedFor(articleId);
      toast.success('Vote recorded!');
      // Refresh top 3 articles to show updated counts
      getTop3Articles();
      // Refresh live poll data to show updated vote counts
      fetchLivePollData();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to vote. Please try again.';
      toast.error(errorMessage);
      
      // If user already voted, refresh the vote status
      if (errorMessage.includes('already voted')) {
        checkUserVote();
      }
      
      // If article is no longer available, refresh the data
      if (errorMessage.includes('no longer available')) {
        fetchLivePollData();
        getTop3Articles();
        checkUserVote();
      }
    }
  };

  // Create debate in the database
  const createDebate = async (winner: any) => {
    try {
      
      const token = await session?.getToken();
      const response = await fetch('/api/debate/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          articleId: winner.id,
          articleTitle: winner.title,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        
        // Transition to debate phase with the winning article
        setSelectedArticle({
          id: winner.id,
          title: winner.title,
          description: '',
          source: { name: 'Unknown' },
          url: '#',
          publishedAt: new Date().toISOString(),
          totalVotes: winner.votes
        });
        setVotingPhase('debate');
        
        toast.success(`🎉 "${winner.title}" won with ${winner.votes} votes! Live debate starting now!`);
        return true;
      } else {
        const errorData = await response.json();
        toast.error(`Failed to create debate: ${errorData.error || 'Unknown error'}`);
        return false;
      }
    } catch (error) {
      toast.error('Error creating debate. Please try again.');
      return false;
    }
  };

  // Fetch approval rating when news articles change (but don't show loading on refresh)
  useEffect(() => {
    if (newsArticles.length > 0 && approvalRating === null) {
      fetchApprovalRating(true);
    }
  }, [newsArticles]);

  // Fetch user's approval vote when they sign in
  useEffect(() => {
    if (isSignedIn) {
      fetchUserApprovalVote();
    } else {
      setUserApprovalVote(null);
    }
  }, [isSignedIn]);

  // Refresh approval rating and community metrics every 5 minutes (smoothly, without flickering)
  useEffect(() => {
    const interval = setInterval(() => {
      // Update metrics in background without showing loading state
      if (newsArticles.length > 0) {
        fetchApprovalRating(false); // Don't show loading on refresh
      }
      // Update platform stats smoothly without showing loading
      fetchPlatformStats(false); // Don't show loading on refresh
    }, 5 * 60 * 1000); // Refresh every 5 minutes

    return () => clearInterval(interval);
  }, [newsArticles]);

  // Heartbeat to keep user active in real-time tracker
  useEffect(() => {
    if (!isSignedIn) return;

    const heartbeat = async () => {
      try {
        // Record user activity to track live users
        await fetch('/api/record-interaction', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            article_id: 'homepage',
            user_id: session?.user?.id || 'anonymous',
            interaction_type: 'view',
            interaction_data: {
              page: 'home',
              timestamp: new Date().toISOString()
            }
          })
        });
        
        // Also fetch live metrics to keep the connection active
        await fetch('/api/community/live-metrics');
      } catch (error) {
      }
    };

    // Send heartbeat every 90 seconds for more frequent tracking
    const interval = setInterval(heartbeat, 90 * 1000);
    
    // Send initial heartbeat
    heartbeat();

    return () => clearInterval(interval);
  }, [isSignedIn, session]);

  // Refresh live poll data periodically to stay in sync with backend
  useEffect(() => {
    const interval = setInterval(() => {
      fetchLivePollData();
    }, 10 * 60 * 1000); // Refresh every 10 minutes

    return () => clearInterval(interval);
  }, []);

  // Refresh vote counts when user returns to the page
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && isSignedIn) {
        // Page became visible, refresh vote data to get updated counts
        fetchLivePollData();
        getTop3Articles();
        checkUserVote();
        fetchApprovalRating();
        fetchUserApprovalVote();
      }
    };

    const handleFocus = () => {
      if (isSignedIn) {
        // Window gained focus, refresh vote data to get updated counts
        fetchLivePollData();
        getTop3Articles();
        checkUserVote();
        fetchApprovalRating();
        fetchUserApprovalVote();
      }
    };

    const handleVoteUpdate = () => {
      // Custom event fired when votes are updated elsewhere
      if (isSignedIn) {
        fetchLivePollData();
        getTop3Articles();
        checkUserVote();
        fetchApprovalRating();
        fetchUserApprovalVote();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('voteUpdated', handleVoteUpdate);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('voteUpdated', handleVoteUpdate);
    };
  }, [isSignedIn]);

  // Refresh top 3 articles every 10 minutes
  useEffect(() => {
    // Initial fetch
    getTop3Articles();
    
    const interval = setInterval(() => {
      getTop3Articles();
    }, 10 * 60 * 1000); // 10 minutes

    return () => clearInterval(interval);
  }, []);

  // Fetch user approval vote when authentication state changes
  useEffect(() => {
    if (isLoaded) {
      fetchUserApprovalVote();
    }
  }, [isLoaded, isSignedIn]);

  // Update refresh timer every second and trigger refresh when timer reaches 0
  useEffect(() => {
    if (!nextRefresh) return;
    
    // Clear any existing timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    
    // Set initial timer display with remaining time
    const initialTimeUntilRefresh = nextRefresh.getTime() - Date.now();
    setTimerDisplay(initialTimeUntilRefresh);
    
    timerRef.current = setInterval(() => {
      const now = Date.now();
      const timeUntilRefresh = nextRefresh.getTime() - now;
      
      
      if (timeUntilRefresh <= 0) {
        // Timer reached 0, trigger refresh
        getTop3Articles().then(() => {
        }).catch((error) => {
        });
        // Clear the timer since we're refreshing
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
      } else {
        // Update timer display with remaining time
        setTimerDisplay(timeUntilRefresh);
      }
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [nextRefresh]);

  // Show minimal loading - don't block the entire page
  // Auth will load in background, content can render immediately

  // Allow unauthenticated users to see the content and navigate
  // The sidebar will be visible and functional for all users

  // Find the article with the most votes (new hot topic logic)
  const findHotTopic = async () => {
    try {
      const response = await fetch('/api/vote/hot-topic');
          if (response.ok) {
        const data = await response.json();
        if (data.hotTopic) {
          setHotTopic(data.hotTopic);
          return data.hotTopic;
        } else {
        }
      } else {
      }
    } catch (error) {
    }
    return null;
  };

  // Handle approval rating vote
  const handleApprovalVote = async (value: number) => {
    
    // Check if user is signed in first - wait for auth to be loaded
    if (!isLoaded) {
      toast.error('Please wait while we verify your authentication...');
      return;
    }
    
    if (!isSignedIn) {
      toast.error('You need to be signed in to vote on presidential approval');
      return;
    }

    // Check if this is a toggle off (clicking the same vote again)
    const isToggleOff = userApprovalVote === value;
    
    // Update UI immediately to prevent brief appearance of unselected state
    setUserApprovalVote(isToggleOff ? null : value);
    setApprovalVoting(true);
    
    try {
      const token = await session?.getToken();
      
      if (!token) {
        toast.error('Authentication token not available. Please try signing in again.');
        return;
      }
      
      const response = await fetch('/api/vote/approval-rating', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          vote: isToggleOff ? null : (value === 1 ? 'approve' : 'disapprove'),
          userId: clerkUserId,
          isToggleOff: isToggleOff
        }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          toast.error('You need to be signed in to vote on presidential approval');
        } else {
          throw new Error('Failed to vote');
        }
        return;
      }

      const data = await response.json();
      setApprovalRating(data.data);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('politix-xp-refresh'));
      }
      toast.success('Presidential approval vote recorded!');
    } catch (error) {
      toast.error('Failed to vote. Please try again.');
      // Revert the UI state on error
      setUserApprovalVote(null);
    } finally {
      setApprovalVoting(false);
    }
  };


  return (
    <main className="min-h-screen bg-background flex flex-col">

      {/* Top Search Bar - Full Width */}
      <div className="w-full bg-primary text-primary-foreground py-3 px-4">
        <div className="w-full flex items-center justify-center">
          <Button
            onClick={() => setShowSearch(true)}
            variant="secondary"
            className="flex items-center gap-2 w-full max-w-2xl"
          >
            <Search className="w-4 h-4" />
            Search Articles
          </Button>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-start w-full px-8 py-8">
        <div className="flex flex-col w-full">
          <AnimatedSection delay={100}>
            <section className="mb-12 w-full mt-8">
              <div className="text-center mb-8">
                <h1 className="text-5xl font-bold mb-4">
                  Today's Approval: <span className="text-primary">
                    {approvalLoading && approvalRating === null ? '...' : approvalRating ? `${safeRender(approvalRating.percentage)}%` : '0%'}
                  </span>
                </h1>
                <p className="text-xl text-muted-foreground mb-6">Join the Debate</p>

              {/* First-time user notification */}
              {showProfileNotification && (
                <div className="relative z-[1] max-w-3xl mx-auto mb-8 shadow-sm rounded-xl border border-blue-200 overflow-hidden">
                  {/* router.push instead of <Link> — more reliable when nested in layout / client trees */}
                  <div
                    role="link"
                    tabIndex={0}
                    className="block p-6 pr-14 text-left bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl cursor-pointer transition-colors hover:from-blue-100/90 hover:to-indigo-100/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
                    aria-label="Open Settings to set your Political Affiliation"
                    onClick={() => router.push('/settings')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        router.push('/settings');
                      }
                    }}
                  >
                    <div className="flex items-start space-x-4">
                      <div className="flex-shrink-0">
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        </div>
                      </div>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900 mb-2">
                          Complete Your Profile Setup
                        </h3>
                        <p className="text-gray-700 leading-relaxed mb-3">
                          Help other community members understand your perspective by setting your Political Affiliation.
                          This creates a more informed and respectful discussion environment for everyone.
                        </p>
                        <div className="flex justify-center">
                          <div className="flex items-center justify-center text-sm text-blue-600 font-medium">
                            <svg className="h-4 w-4 mr-2 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            Go to Settings to change your Political Affiliation
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowProfileNotification(false);
                      const userSpecificKey = `profileNotificationDismissed_${clerkUserId}`;
                      await setPreference(userSpecificKey, 'true');
                      setTimeout(() => {
                        if (getPreference(userSpecificKey) === 'true') {
                          setShowProfileNotification(false);
                        }
                      }, 100);
                    }}
                    className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors duration-200 z-10"
                    aria-label="Dismiss notification"
                  >
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              )}

              {/* Debate Phase - Hot Topic Being Debated */}
              {votingPhase === 'debate' && selectedArticle && (
                <div className="bg-gradient-to-r from-red-50 to-orange-50 border-2 border-red-200 rounded-lg shadow-lg p-6 max-w-2xl mx-auto text-center">
                  <div className="mb-6">
                    <div className="flex items-center justify-center gap-2 mb-4">
                      <Flame className="h-8 w-8 text-red-500 shrink-0" aria-hidden />
                      <h2 className="text-3xl font-bold text-red-600">HOT TOPIC BEING DEBATED</h2>
                      <Flame className="h-8 w-8 text-red-500 shrink-0" aria-hidden />
                    </div>
                    
                    <div className="bg-white border-2 border-red-300 rounded-lg p-4 mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <Trophy className="h-7 w-7 text-red-700 shrink-0" aria-hidden />
                        <span className="text-xl font-bold text-red-800">WINNING ARTICLE</span>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-800 mb-2">{safeRender(selectedArticle?.title)}</h3>
                      <p className="text-sm text-red-700 font-medium">Won with {safeRender(selectedArticle?.totalVotes)} votes</p>
                    </div>
                  </div>

                  <div className="mb-6">
                    <p className="text-xl font-semibold text-gray-700 mb-4">Voting has ended. The live debate is happening now!</p>
                    <Link 
                      href="/debate"
                      className="bg-red-600 text-white px-8 py-4 rounded-lg font-bold text-lg hover:bg-red-700 transition-colors inline-block shadow-lg"
                    >
                      JOIN LIVE DEBATE
                    </Link>
                  </div>
                  
                  <div className="text-sm text-gray-600 bg-white/50 rounded-lg p-3">
                    <p className="font-medium">Structured debate rounds with hook submission and voting</p>
                    <p>Choose your side: Good or Bad • Real-time messaging • Audience participation</p>
                  </div>
                </div>
              )}
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12 w-full items-stretch">
            {/* Real-time Approval Rating Card */}
            <div className="bg-card rounded-lg shadow-lg p-6 relative overflow-hidden h-full flex flex-col">
              {/* Background decoration */}
              <div className="absolute top-0 right-0 w-20 h-20 bg-primary/5 rounded-full -translate-y-10 translate-x-10"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-accent/10 rounded-full translate-y-8 -translate-x-8"></div>
              
              <div className="relative z-10">
                <h2 className="text-2xl font-semibold mb-4 text-center">Community Presidential Approval</h2>
                {approvalLoading && approvalRating === null ? (
                  <div className="text-center py-8">
                    <div className="animate-pulse space-y-3">
                      <div className="h-12 bg-muted rounded w-24 mx-auto"></div>
                      <div className="h-3 bg-muted rounded w-full"></div>
                      <div className="h-8 bg-muted rounded w-32 mx-auto"></div>
                    </div>
                  </div>
                ) : approvalRating ? (
                  <>
                    <div className="text-4xl font-bold text-primary mb-4 text-center">
                      {safeRender(approvalRating.percentage)}%
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span>Approve</span>
                        <span>Disapprove</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-3">
                        <div 
                          className="bg-primary h-3 rounded-full transition-all duration-1000 ease-out"
                          style={{ width: `${safeRender(approvalRating.percentage)}%` }}
                        ></div>
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{(Number(safeRender(approvalRating.approve)) || 0).toLocaleString()} votes</span>
                        <span>{(Number(safeRender(approvalRating.disapprove)) || 0).toLocaleString()} votes</span>
                      </div>
                      <div className="text-xs text-muted-foreground text-center mb-4">
                        Based on Politix users • Updated just now
                      </div>
                      <div className="flex justify-center space-x-3">
                        <button
                          onClick={() => handleApprovalVote(1)}
                          disabled={approvalVoting}
                          className={`px-4 py-2 rounded-md font-medium transition-all duration-100 text-sm ${
                            userApprovalVote === 1
                              ? 'bg-green-600 text-white shadow-lg ring-2 ring-green-300 ring-opacity-50'
                              : userApprovalVote === -1
                              ? 'bg-gray-400 text-gray-200'
                              : 'bg-green-600 text-white hover:bg-green-700'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          {approvalVoting ? 'Voting...' : 'Approve'}
                        </button>
                        <button
                          onClick={() => handleApprovalVote(-1)}
                          disabled={approvalVoting}
                          className={`px-4 py-2 rounded-md font-medium transition-all duration-100 text-sm ${
                            userApprovalVote === -1
                              ? 'bg-red-600 text-white shadow-lg ring-2 ring-red-300 ring-opacity-50'
                              : userApprovalVote === 1
                              ? 'bg-gray-400 text-gray-200'
                              : 'bg-red-600 text-white hover:bg-red-700'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          {approvalVoting ? 'Voting...' : 'Disapprove'}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-muted-foreground">No approval data available</div>
                  </div>
                )}
                
                {/* Bottom section with additional info */}
                <div className="mt-6 pt-4 border-t border-border/20">
                  <div className="flex items-center justify-center space-x-6 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                      <span>Based on user votes</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      <span>Real-time data</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Latest News Card (dynamic) */}
            <div className="bg-card rounded-lg shadow-lg p-6 relative overflow-hidden h-full flex flex-col">
              {/* Background decoration */}
              <div className="absolute top-0 left-0 w-18 h-18 bg-accent/5 rounded-full -translate-y-9 -translate-x-9"></div>
              <div className="absolute bottom-0 right-0 w-14 h-14 bg-primary/10 rounded-full translate-y-7 translate-x-7"></div>
              
              <div className="relative z-10">
                <h2 className="text-2xl font-semibold mb-4 text-center">Latest News</h2>
                <div className="space-y-4 text-center">
                  {newsLoading && latestNews.length === 0 ? (
                    <div className="animate-pulse space-y-4">
                      <div className="h-20 bg-muted rounded"></div>
                      <div className="h-20 bg-muted rounded"></div>
                    </div>
                  ) : newsError ? (
                    <div className="text-red-500">{newsError}</div>
                  ) : latestNews.length === 0 ? (
                    <div className="text-muted-foreground">No news found.</div>
                  ) : (
                    latestNews.map((article) => (
                    <div className="border-b pb-4" key={article.title}>
                      <h3 className="font-medium mb-2">{article.title}</h3>
                      <p className="text-sm text-muted-foreground mb-2">
                        {article.publishedAt ? format(new Date(article.publishedAt), "MMMM do, yyyy, h:mm a") : 'Date not available'}
                      </p>
                      <a 
                        href={article.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-blue-600 underline transition-colors"
                      >
                        Read More
                        <ExternalLink size={12} />
                      </a>
                    </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Live Community Activity Card */}
            <div className="bg-gradient-to-br from-card to-card/80 rounded-xl shadow-xl border border-border/50 p-4 relative overflow-hidden h-full min-h-0 flex flex-col">
              {/* Background decoration */}
              <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -translate-y-12 translate-x-12"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-accent/10 rounded-full translate-y-8 -translate-x-8"></div>
              
              <div className="relative z-10 flex flex-col flex-1 min-h-0">
                <div className="flex items-center gap-2 mb-4 shrink-0">
                  <div className="p-1.5 bg-primary/10 rounded-lg">
                    <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-foreground">Live Community</h2>
                    <p className="text-xs text-muted-foreground">
                      Real-time activity
                      {isUpdatingMetrics && (
                        <span className="ml-2 text-blue-600">
                          • Updating...
                        </span>
                      )}
                      {lastUpdated && !isUpdatingMetrics && (
                        <span className="ml-2 text-green-600">
                          • Updated {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex-1 flex flex-col gap-3 min-h-0">
                  {platformStats ? (
                    <>
                      {/* Live Discussions */}
                      <div className="flex-1 min-h-0 flex items-center justify-between p-3 bg-gradient-to-r from-primary/5 to-primary/10 rounded-lg border border-primary/20 hover:shadow-md transition-all duration-300">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 bg-blue-100 rounded-full">
                            <svg className="w-3.5 h-3.5 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-muted-foreground">Live Discussions</div>
                            <div className="text-xs text-muted-foreground/70">Active conversations</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-primary tabular-nums">
                            {(Number(safeRender(platformStats?.totalDiscussions)) || 0).toLocaleString()}
                          </div>
                          <div className="text-xs text-blue-600 font-medium">Topics</div>
                        </div>
                      </div>

                      {/* Total Comments */}
                      <div className="flex-1 min-h-0 flex items-center justify-between p-3 bg-gradient-to-r from-secondary/5 to-secondary/10 rounded-lg border border-purple-500/50 hover:shadow-md transition-all duration-300">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 bg-purple-100 rounded-full">
                            <svg className="w-3.5 h-3.5 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                            </svg>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-muted-foreground">Total Comments</div>
                            <div className="text-xs text-muted-foreground/70">Community engagement</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold text-secondary-foreground tabular-nums">
                            {(Number(safeRender(platformStats?.totalComments)) || 0).toLocaleString()}
                          </div>
                          <div className="text-xs text-purple-600 font-medium">Posts</div>
                        </div>
                      </div>

                      {/* Top Commenter */}
                      {platformStats?.topCommenter && (
                        <div className="flex-1 min-h-0 flex items-center justify-between p-3 bg-gradient-to-r from-yellow-50 to-amber-100 rounded-lg border border-yellow-200 hover:shadow-md transition-all duration-300">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 bg-yellow-200 rounded-full">
                              <svg className="w-3.5 h-3.5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                              </svg>
                            </div>
                            <div>
                              <div className="text-sm font-medium text-yellow-800">Top Commenter</div>
                              <div className="text-xs text-yellow-600">Most active contributor</div>
                            </div>
                          </div>
                          <div className="text-right max-w-[40%]">
                            <div className="text-sm font-bold text-yellow-800 truncate">
                              {safeRender(platformStats.topCommenter?.username)}
                            </div>
                            <div className="text-xs text-yellow-600 font-medium">
                              {safeRender(String(platformStats.topCommenter?.commentCount || 0))} comments
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Top User */}
                      {platformStats.topUsers.length > 0 && (
                        <div className="flex-1 min-h-0 flex flex-col justify-center p-3 bg-gradient-to-r from-yellow-50 to-yellow-100 rounded-lg border border-yellow-200 hover:shadow-md transition-all duration-300">
                          <div className="flex items-center gap-2 mb-2">
                            <div className="p-1.5 bg-yellow-100 rounded-full">
                              <svg className="w-3.5 h-3.5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                              </svg>
                            </div>
                            <div>
                              <div className="text-sm font-medium text-muted-foreground">Most Active User</div>
                              <div className="text-xs text-muted-foreground/70">Top contributor</div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 bg-gradient-to-br from-blue-600 to-blue-700 rounded-full flex items-center justify-center text-white font-bold text-xs border-2 border-white shadow-sm">
                                {safeRender(platformStats.topUsers[0]?.username)?.charAt(0).toUpperCase() || '?'}
                              </div>
                              <div>
                                <div className="font-semibold text-foreground text-sm">
                                  {safeRender(platformStats.topUsers[0]?.username) || 'Unknown User'}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {safeRender(String(platformStats.topUsers[0]?.totalActivity || 0))} activities
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-bold text-yellow-600">
                                #1
                              </div>
                              <div className="text-xs text-muted-foreground">Rank</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col gap-3 min-h-[12rem]">
                      <div className="flex-1 animate-pulse bg-muted/60 rounded-lg" />
                      <div className="flex-1 animate-pulse bg-muted/60 rounded-lg" />
                      <div className="flex-1 animate-pulse bg-muted/60 rounded-lg" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
            </AnimatedSection>
        </div>
        
        {/* Category Tabs */}
        <AnimatedSection delay={200}>
          <div className="w-full max-w-6xl mx-auto px-4 py-6">
            <div className="flex gap-2 border-b border-gray-200 justify-center">
              {(['all', 'news', 'politics', 'sports'] as const).map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
                    selectedCategory === category
                      ? 'border-blue-600 text-blue-600'
                      : 'border-transparent text-gray-600 hover:text-gray-900 hover:border-gray-300'
                  }`}
                >
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </AnimatedSection>
        
        <AnimatedSection delay={300}>
          <div className="w-full max-w-6xl mx-auto px-2 sm:px-3 md:px-6">
            <NewsFeed 
              nextFetchTime={nextFetchTime}
              articles={newsArticles.filter(article => {
                if (selectedCategory === 'all') return true;
                
                // Try to determine category from title/description
                const text = `${article.title} ${article.description}`.toLowerCase();
                
                if (selectedCategory === 'politics') {
                  return text.includes('politics') || text.includes('politician') || 
                         text.includes('congress') || text.includes('senate') || 
                         text.includes('election') || text.includes('campaign') ||
                         text.includes('government') || text.includes('president') ||
                         text.includes('biden') || text.includes('trump');
                }
                
                if (selectedCategory === 'sports') {
                  return text.includes('sport') || text.includes('game') || 
                         text.includes('team') || text.includes('athlete') ||
                         text.includes('nfl') || text.includes('nba') || 
                         text.includes('mlb') || text.includes('soccer') ||
                         text.includes('football') || text.includes('basketball') ||
                         text.includes('baseball') || text.includes('player');
                }
                
                if (selectedCategory === 'news') {
                  // For news, show articles that don't clearly fall into politics or sports
                  const isPolitics = text.includes('politics') || text.includes('congress') || 
                                    text.includes('senate') || text.includes('election');
                  const isSports = text.includes('sport') || text.includes('game') || 
                                  text.includes('team') || text.includes('athlete');
                  return !isPolitics && !isSports;
                }
                
                return true;
              })} 
              loading={newsLoading} 
              error={newsError} 
            />
          </div>
        </AnimatedSection>
      </div>
      
      {/* Search Modal */}
      {showSearch && (
        <SearchModal onClose={() => setShowSearch(false)} />
      )}

      {/* Debate Winner Popup */}
      {showDebatePopup && winningArticle && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowDebatePopup(false);
            }
          }}
        >
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 relative">
            <button
              onClick={() => setShowDebatePopup(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 text-xl font-bold"
            >
              ×
            </button>
            <div className="text-center">
              <div className="mb-4">
                <div className="flex justify-center mb-3">
                  <CheckCircle className="h-14 w-14 text-green-600" aria-hidden />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  Voting Complete!
                </h2>
                <p className="text-gray-600 mb-4">
                  The winning article has been selected for live debate
                </p>
              </div>
              
              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <h3 className="font-semibold text-lg mb-2">Winning Article</h3>
                <p className="text-sm text-gray-700 mb-2 line-clamp-3">{safeRender(winningArticle?.title)}</p>
                <p className="text-xs text-gray-500">
                  Won with {safeRender(String(winningArticle?.votes || 0))} vote{String(winningArticle?.votes || 0) !== '1' ? 's' : ''}
                </p>
              </div>
              
              <div className="space-y-3">
                <button
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowDebatePopup(false);
                    
                    try {
                      // Create debate first
                      const success = await createDebate(winningArticle);
                      if (success) {
                        // Redirect to debate page
                        window.location.href = '/debate';
                      } else {
                        toast.error('Failed to create debate. Please try again.');
                      }
                    } catch (error) {
                      toast.error('Error creating debate. Please try again.');
                    }
                  }}
                  className="w-full bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  Join Live Debate
                </button>
                
                <button
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowDebatePopup(false);
                    
                    try {
                      // Create debate without redirecting
                      const success = await createDebate(winningArticle);
                      if (success) {
                        toast.success('Debate created! You can join later from the Debate tab.');
                      } else {
                        toast.error('Failed to create debate. Please try again.');
                      }
                    } catch (error) {
                      toast.error('Error creating debate. Please try again.');
                    }
                  }}
                  className="w-full bg-gray-200 text-gray-700 px-6 py-3 rounded-lg font-semibold hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  Maybe Later
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </main>
  )
} 