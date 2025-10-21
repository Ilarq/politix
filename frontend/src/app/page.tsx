"use client";
import Link from 'next/link'
import { NewsFeed } from '@/components/news/news-feed'
import { SearchModal } from '@/components/ui/search'
import React, { useEffect, useState, useRef } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { Article } from '@/types/article';
import { useVote } from '@/hooks/use-vote';
import { useAuthSafe, useClerkSafe } from '@/hooks/use-auth-safe';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { SignupRedirect } from '@/components/auth/signup-redirect';
import toast from 'react-hot-toast';
import { Search, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NewsUpdateTimer } from '@/components/news/news-update-timer';
import { safeRender } from '@/lib/utils';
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
  const [approvalRating, setApprovalRating] = useState({ approve: 0, disapprove: 0, percentage: 0 });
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
  const { preferences, setPreference, getPreference } = useUserPreferences();
  const router = useRouter();

  // Ref to track the timer interval
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  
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
          console.error('fetchLivePollData: Expected JSON but received non-JSON response');
        }
      }
    } catch (error) {
      console.error('Error fetching live poll data:', error);
    }
  };

  // Check if user is first-time and show profile notification
  useEffect(() => {
    if (isSignedIn && isLoaded && clerkUserId) {
      // Check if this specific user has dismissed the notification
      const userSpecificKey = `profileNotificationDismissed_${clerkUserId}`;
      if (getPreference(userSpecificKey) !== 'true') {
        // Show notification for this specific user
        setShowProfileNotification(true);
      }
    }
  }, [isSignedIn, isLoaded, clerkUserId, getPreference]);

  // All useEffect hooks must be called before any conditional returns
  useEffect(() => {
    // Immediately fetch live poll data
    fetchLivePollData();
    // Fetch platform statistics
    fetchPlatformStats();
    // Fetch approval rating
    fetchApprovalRating();
    // Fetch user's approval vote
    fetchUserApprovalVote();
    
    setNewsLoading(true);
    setNewsError(null);
    fetch('/api/news-cache/cached')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`);
        }
        const contentType = res.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          return res.json();
        } else {
          const textContent = await res.text();
          console.error('Expected JSON but received:', textContent);
          throw new Error('Server returned non-JSON response');
        }
      })
      .then(async (data) => {
        // Handle the new API response format
        const articles = data.data?.articles || data.articles || [];
        const sorted = articles.sort(
          (a: Article, b: Article) => {
            const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
            const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
            return dateB - dateA;
          }
        );
        setNewsArticles(sorted);
        setLatestNews(sorted.slice(0, 2)); // Show the 2 most recent
        // Get top 3 articles for voting
        await getTop3Articles();
        // Check user vote status
        await checkUserVote();
        
        // Check Supabase preferences for existing vote status (fallback)
        const storedVote = getPreference('userVotedFor', '');
        if (storedVote && !userVotedFor) {
          setUserVotedFor(storedVote);
        }
        // Fetch live poll data
        try {
          const livePollResponse = await fetch('/api/vote/top3');
          if (livePollResponse.ok) {
            const livePollDataResult = await livePollResponse.json();
            // Transform the data to match the expected format
            const articles = livePollDataResult.articles || [];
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
          }
        } catch (error) {
          console.error('Error fetching live poll data:', error);
        }
      })
      .catch((err) => {
        setNewsError(err.message || 'Failed to fetch news');
      })
      .finally(() => setNewsLoading(false));
  }, []);

  // Track approval rating loading state to prevent multiple simultaneous calls
  const approvalLoadingRef = useRef(false);
  
  // Fetch overall approval rating from all votes
  const fetchApprovalRating = async () => {
    // Prevent multiple simultaneous calls
    if (approvalLoadingRef.current) {
      return;
    }
    
    approvalLoadingRef.current = true;
    
    try {
      setApprovalLoading(true);
      const response = await fetch('/api/vote/approval-rating');
      if (response.ok) {
        const data = await response.json();
        setApprovalRating(data.data);
      } else {
        // Fallback: calculate from all articles' votes
        const allVotes = { approve: 0, disapprove: 0 };
        for (const article of newsArticles) {
          if (article.id) {
            try {
              const voteResponse = await fetch(`/api/vote/${article.id}`);
              if (voteResponse.ok) {
                const contentType = voteResponse.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                  const voteData = await voteResponse.json();
                  allVotes.approve += voteData.upvotes || 0;
                  allVotes.disapprove += voteData.downvotes || 0;
                } else {
                  console.error('Non-JSON response for article vote:', article.id);
                }
              } else {
                console.error('Failed to fetch votes for article:', article.id, voteResponse.status);
              }
            } catch (error) {
              console.error('Error fetching votes for article:', article.id, error);
            }
          }
        }
        const total = allVotes.approve + allVotes.disapprove;
        const percentage = total > 0 ? Math.round((allVotes.approve / total) * 100) : 0;
        setApprovalRating({ ...allVotes, percentage });
      }
    } catch (error) {
      console.error('Error fetching approval rating:', error);
      setApprovalRating({ approve: 0, disapprove: 0, percentage: 0 });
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
        console.error('Failed to fetch user approval vote:', response.status, response.statusText);
      }
    } catch (error) {
      console.error('Error fetching user approval vote:', error);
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
      console.error('Error fetching top 3 most upvoted articles:', error);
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
      console.error('Error checking user vote:', error);
    }
  };

  // Fetch platform statistics
  const fetchPlatformStats = async () => {
    try {
      setIsUpdatingMetrics(true);
      const response = await fetch('/api/stats/platform');
      if (response.ok) {
        const data = await response.json();
        setPlatformStats(data);
        setLastUpdated(new Date());
      }
    } catch (error) {
      console.error('Error fetching platform stats:', error);
    } finally {
      setIsUpdatingMetrics(false);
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
      console.error('Error voting:', error);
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
        console.error('Failed to create debate:', response.status, errorData);
        toast.error(`Failed to create debate: ${errorData.error || 'Unknown error'}`);
        return false;
      }
    } catch (error) {
      console.error('Error creating debate:', error);
      toast.error('Error creating debate. Please try again.');
      return false;
    }
  };

  // Fetch approval rating when news articles change
  useEffect(() => {
    if (newsArticles.length > 0) {
      fetchApprovalRating();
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

  // Refresh approval rating and community metrics periodically
  useEffect(() => {
    const interval = setInterval(() => {
      if (newsArticles.length > 0) {
        fetchApprovalRating();
      }
      fetchPlatformStats();
    }, 60000); // Refresh every minute

    return () => clearInterval(interval);
  }, [newsArticles]);

  // Refresh community metrics every 30 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      fetchPlatformStats();
    }, 30 * 60 * 1000); // Refresh every 30 minutes

    return () => clearInterval(interval);
  }, []);

  // Heartbeat to keep user active in real-time tracker
  useEffect(() => {
    if (!isSignedIn) return;

    const heartbeat = async () => {
      try {
        // Make a simple request to keep user active
        await fetch('/api/community/live-metrics');
      } catch (error) {
      }
    };

    // Send heartbeat every 30 seconds
    const interval = setInterval(heartbeat, 30000);
    
    // Send initial heartbeat
    heartbeat();

    return () => clearInterval(interval);
  }, [isSignedIn]);

  // Refresh live poll data periodically to stay in sync with backend
  useEffect(() => {
    const interval = setInterval(() => {
      fetchLivePollData();
    }, 10000); // Refresh every 10 seconds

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
          console.error('Refresh failed:', error);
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

  // Show loading while checking auth status
  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Redirect unauthenticated users to welcome page
  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.push('/welcome');
    }
  }, [isLoaded, isSignedIn, router]);

  // If not signed in, don't render anything (will redirect)
  if (!isSignedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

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
        console.error('Failed to fetch hot topic:', response.status, response.statusText);
      }
    } catch (error) {
      console.error('Error fetching hot topic:', error);
    }
    return null;
  };

  // Handle approval rating vote
  const handleApprovalVote = async (value: number) => {
    // Update UI immediately to prevent brief appearance of unselected state
    setUserApprovalVote(value);
    setApprovalVoting(true);
    
    try {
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
      
      const response = await fetch('/api/vote/approval-rating', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ 
          vote: value === 1 ? 'approve' : 'disapprove',
          userId: userId
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to vote');
      }

      const data = await response.json();
      setApprovalRating(data.data);
      toast.success('Approval vote recorded!');
    } catch (error) {
      console.error('Error voting on approval:', error);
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
                    {approvalLoading ? '...' : `${safeRender(approvalRating?.percentage)}%`}
                  </span>
                </h1>
                <p className="text-xl text-muted-foreground mb-6">Join the Debate</p>

              {/* First-time user notification */}
              {showProfileNotification && (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 max-w-3xl mx-auto mb-8 shadow-sm">
                  <div className="flex items-start justify-between">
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
                          Help other community members understand your perspective by setting your political affiliation. 
                          This creates a more informed and respectful discussion environment for everyone.
                        </p>
                        <div className="flex justify-center">
                          <div className="flex items-center justify-center text-sm text-blue-600 font-medium">
                            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            Go to Settings to change your political affiliation
                          </div>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setShowProfileNotification(false);
                        // Use user-specific key so each user can dismiss individually
                        const userSpecificKey = `profileNotificationDismissed_${clerkUserId}`;
                        setPreference(userSpecificKey, 'true');
                      }}
                      className="flex-shrink-0 ml-6 p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors duration-200"
                      aria-label="Dismiss notification"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}

              {/* Debate Phase - Hot Topic Being Debated */}
              {votingPhase === 'debate' && selectedArticle && (
                <div className="bg-gradient-to-r from-red-50 to-orange-50 border-2 border-red-200 rounded-lg shadow-lg p-6 max-w-2xl mx-auto text-center">
                  <div className="mb-6">
                    <div className="flex items-center justify-center gap-2 mb-4">
                      <span className="text-3xl">🔥</span>
                      <h2 className="text-3xl font-bold text-red-600">HOT TOPIC BEING DEBATED</h2>
                      <span className="text-3xl">🔥</span>
                    </div>
                    
                    <div className="bg-white border-2 border-red-300 rounded-lg p-4 mb-6">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-2xl">🏆</span>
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
                      🎯 JOIN LIVE DEBATE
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

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12 w-full">
            {/* Real-time Approval Rating Card */}
            <div className="bg-card rounded-lg shadow-lg p-6 relative overflow-hidden">
              {/* Background decoration */}
              <div className="absolute top-0 right-0 w-20 h-20 bg-primary/5 rounded-full -translate-y-10 translate-x-10"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-accent/10 rounded-full translate-y-8 -translate-x-8"></div>
              
              <div className="relative z-10">
                <h2 className="text-2xl font-semibold mb-4 text-center">Community Approval Rating</h2>
                {approvalLoading ? (
                  <div className="text-center py-8">
                    <div className="text-muted-foreground">Loading approval data...</div>
                  </div>
                ) : (
                  <>
                    <div className="text-4xl font-bold text-primary mb-4 text-center">
                      {safeRender(approvalRating?.percentage)}%
                    </div>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span>Approve</span>
                        <span>Disapprove</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-3">
                        <div 
                          className="bg-primary h-3 rounded-full transition-all duration-1000 ease-out"
                          style={{ width: `${safeRender(approvalRating?.percentage)}%` }}
                        ></div>
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{(Number(safeRender(approvalRating?.approve)) || 0).toLocaleString()} votes</span>
                        <span>{(Number(safeRender(approvalRating?.disapprove)) || 0).toLocaleString()} votes</span>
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
            <div className="bg-card rounded-lg shadow-lg p-6 relative overflow-hidden">
              {/* Background decoration */}
              <div className="absolute top-0 left-0 w-18 h-18 bg-accent/5 rounded-full -translate-y-9 -translate-x-9"></div>
              <div className="absolute bottom-0 right-0 w-14 h-14 bg-primary/10 rounded-full translate-y-7 translate-x-7"></div>
              
              <div className="relative z-10">
                <h2 className="text-2xl font-semibold mb-4 text-center">Latest News</h2>
                <div className="space-y-4 text-center">
                  {newsLoading ? (
                    <div className="text-muted-foreground">Loading news...</div>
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
            <div className="bg-gradient-to-br from-card to-card/80 rounded-xl shadow-xl border border-border/50 p-4 relative overflow-hidden">
              {/* Background decoration */}
              <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full -translate-y-12 translate-x-12"></div>
              <div className="absolute bottom-0 left-0 w-16 h-16 bg-accent/10 rounded-full translate-y-8 -translate-x-8"></div>
              
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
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

                <div className="space-y-3">
                  {platformStats ? (
                    <>
                      {/* Live Discussions */}
                      <div className="flex items-center justify-between p-3 bg-gradient-to-r from-primary/5 to-primary/10 rounded-lg border border-primary/20 hover:shadow-md transition-all duration-300">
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
                      <div className="flex items-center justify-between p-3 bg-gradient-to-r from-secondary/5 to-secondary/10 rounded-lg border border-secondary/20 hover:shadow-md transition-all duration-300">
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
                        <div className="flex items-center justify-between p-3 bg-gradient-to-r from-yellow-50 to-amber-100 rounded-lg border border-yellow-200 hover:shadow-md transition-all duration-300">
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
                          <div className="text-right">
                            <div className="text-lg font-bold text-yellow-800">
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
                        <div className="p-3 bg-gradient-to-r from-yellow-50 to-yellow-100 rounded-lg border border-yellow-200 hover:shadow-md transition-all duration-300">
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
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                      <p className="text-sm text-muted-foreground">Loading community stats...</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
            </AnimatedSection>
        </div>
        
        {/* News Update Timer */}
        <AnimatedSection delay={200}>
          <div className="w-full max-w-6xl mx-auto">
            <NewsUpdateTimer />
          </div>
        </AnimatedSection>
        
        <AnimatedSection delay={300}>
          <div className="w-full max-w-6xl mx-auto">
            <NewsFeed articles={newsArticles} loading={newsLoading} error={newsError} />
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
                      <div className="text-6xl mb-2">✓</div>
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
                        console.error('Failed to create debate');
                        toast.error('Failed to create debate. Please try again.');
                      }
                    } catch (error) {
                      console.error('Error creating debate:', error);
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
                      console.error('Error creating debate:', error);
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