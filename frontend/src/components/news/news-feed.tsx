"use client";
import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { NewsCard } from './news-card';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Article } from '@/types/article';

interface NewsFeedProps {
  articles: Article[];
  loading: boolean;
  error: string | null;
  nextFetchTime?: string | null;
}

interface VoteCounts {
  [postId: string]: {
    upvotes: number;
    downvotes: number;
  };
}

export function NewsFeed({ articles, loading, error, nextFetchTime }: NewsFeedProps) {
  const [voteCounts, setVoteCounts] = useState<VoteCounts>({});
  const fetchedArticleIds = useRef<Set<string>>(new Set());
  const lastProcessedIds = useRef<string>(''); // Track the last set of IDs we processed
  const [notificationDismissed, setNotificationDismissed] = useState(() => {
    // Check localStorage for dismissal state
    if (typeof window !== 'undefined') {
      return localStorage.getItem('newsRefreshNotificationDismissed') === 'true';
    }
    return false;
  });
  
  // Initialize articlesToShow from localStorage or default to 20
  const [articlesToShow, setArticlesToShow] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('newsArticlesToShow');
      return saved ? parseInt(saved, 10) : 20;
    }
    return 20;
  });

  // Save articlesToShow to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('newsArticlesToShow', articlesToShow.toString());
    }
  }, [articlesToShow]);

  // Get article IDs for comparison - memoize this separately
  const articleIds = useMemo(() => 
    articles.map(a => a.id).filter(Boolean).join(','),
    [articles]
  );

  // Memoize displayed articles to prevent unnecessary re-renders
  const displayedArticles = useMemo(() => {
    if (articles.length > 0) {
      return articles.slice(0, articlesToShow);
    }
    return [];
  }, [articleIds, articlesToShow]); // Use articleIds instead of articles array

  // Memoize article IDs of displayed articles for vote fetching
  const displayedArticleIds = useMemo(() => 
    displayedArticles.map(a => a.id).filter(Boolean).join(','),
    [displayedArticles]
  );

  const handleLoadMore = () => {
    setArticlesToShow(prev => prev + 20); // Load 20 more articles
  };

  useEffect(() => {
    // Guard: Only proceed if we have articles
    if (displayedArticles.length === 0) return;
    
    // If the IDs haven't changed since last time, skip entirely
    if (displayedArticleIds === lastProcessedIds.current) return;
    
    // Update the last processed IDs
    lastProcessedIds.current = displayedArticleIds;
    
    // Check if any articles actually need fetching
    const articlesToFetch = displayedArticles.filter(article => 
      article.id && !fetchedArticleIds.current.has(article.id)
    );
    
    // If no articles need fetching, skip entirely
    if (articlesToFetch.length === 0) return;
    
    const fetchVoteCounts = async () => {
      const counts: VoteCounts = {};
      
      // Mark these articles as being fetched IMMEDIATELY to prevent duplicate requests
      articlesToFetch.forEach(article => {
        if (article.id) {
          fetchedArticleIds.current.add(article.id);
        }
      });
      
      // Fetch votes in parallel with Promise.all for better performance
      const fetchPromises = articlesToFetch.map(async (article) => {
        if (!article.id) return null;
        
      try {
            const response = await fetch(`/api/vote/${article.id}`);
            if (response.ok) {
              const data = await response.json();
            return { id: article.id, counts: data };
            } else {
            return { id: article.id, counts: { upvotes: 0, downvotes: 0 } };
            }
          } catch (error) {
          // Remove from fetched set on error so we can retry
          fetchedArticleIds.current.delete(article.id);
          return { id: article.id, counts: { upvotes: 0, downvotes: 0 } };
          }
      });
      
      const results = await Promise.all(fetchPromises);
      
      // Update counts only for fetched articles
      results.forEach((result) => {
        if (result && result.id) {
          counts[result.id] = result.counts;
        }
      });
      
      setVoteCounts(prev => ({ ...prev, ...counts }));
    };

      fetchVoteCounts();
  }, [displayedArticleIds]); // Only re-fetch when article IDs change

  // Stable callback so NewsCard's useEffect([..., onVoteUpdate]) does not loop infinitely
  const handleVoteUpdate = useCallback((postId: string, newCounts: { upvotes: number; downvotes: number }) => {
    setVoteCounts(prev => ({
      ...prev,
      [postId]: newCounts,
    }));
  }, []);

  // Handle notification dismissal
  const handleDismissNotification = () => {
    setNotificationDismissed(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem('newsRefreshNotificationDismissed', 'true');
    }
  };

  // REMOVED PAGINATION - No more load more functionality

  // Show loading only if loading is true AND we have no articles yet
  if (loading && articles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
        <LoadingSpinner size="xl" />
        <p className="text-sm">Loading news...</p>
      </div>
    );
  }
  if (error && articles.length === 0) return <div className="text-red-500">Error: {error}</div>;
  
  // If we have articles, show them even if loading is still true (for background updates)

  const hasMoreArticles = articles.length > displayedArticles.length;

  return (
    <div className="space-y-4 md:space-y-6 w-full">
      {/* News Refresh Notification */}
      {!notificationDismissed && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-sm text-blue-800">
              Articles refresh every 30 minutes
            </p>
          </div>
          <button
            onClick={handleDismissNotification}
            className="ml-4 text-blue-600 hover:text-blue-800 transition-colors"
            aria-label="Dismiss notification"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      
      {displayedArticles.map((article) => (
        <NewsCard
          key={article.id}
          id={article.id}
          title={article.title}
          content={article.description}
          source={typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown'}
          url={article.url}
          publishedAt={article.publishedAt}
          upvotes={voteCounts[article.id || '']?.upvotes || 0}
          downvotes={voteCounts[article.id || '']?.downvotes || 0}
          imageUrl={article.imageUrl}
          onVoteUpdate={handleVoteUpdate}
        />
      ))}
      
      {/* Load More Articles Button */}
      {hasMoreArticles && (
        <div className="text-center py-8">
          <button
            onClick={handleLoadMore}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Load More Articles ({articles.length - displayedArticles.length} remaining)
          </button>
        </div>
      )}
      
      {/* All articles displayed message */}
      {!hasMoreArticles && displayedArticles.length > 0 && (
        <div className="text-center py-8">
          <p className="text-gray-500 text-sm">
            Showing all {displayedArticles.length} available articles. Scroll up to{' '}
            <button 
              onClick={() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="font-medium text-blue-600 hover:text-blue-800 cursor-pointer underline"
            >
              search for more articles
            </button> using the search bar at the top of the page!
          </p>
        </div>
      )}
    </div>
  );
} 