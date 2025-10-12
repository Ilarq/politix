"use client";
import React, { useEffect, useState } from 'react';
import { NewsCard } from './news-card';
import { Article } from '@/types/article';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface NewsFeedProps {
  articles: Article[];
  loading: boolean;
  error: string | null;
}

interface VoteCounts {
  [postId: string]: {
    upvotes: number;
    downvotes: number;
  };
}

export function NewsFeed({ articles, loading, error }: NewsFeedProps) {
  const [voteCounts, setVoteCounts] = useState<VoteCounts>({});
  const [displayedArticles, setDisplayedArticles] = useState<Article[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const articlesPerPage = 10;

  // Initialize displayed articles when articles change
  useEffect(() => {
    if (articles.length > 0) {
      setDisplayedArticles(articles.slice(0, articlesPerPage));
      setCurrentPage(1);
    }
  }, [articles, articlesPerPage]);

  useEffect(() => {
    const fetchVoteCounts = async () => {
      const counts: VoteCounts = {};
      for (const article of displayedArticles) {
        if (article.id) {
      try {
            const response = await fetch(`/api/vote/${article.id}`);
            if (response.ok) {
              const data = await response.json();
              counts[article.id] = data;
            } else {
              console.error('Failed to fetch vote counts for article:', article.id);
              counts[article.id] = { upvotes: 0, downvotes: 0 };
            }
          } catch (error) {
            console.error('Error fetching vote counts:', error);
            counts[article.id] = { upvotes: 0, downvotes: 0 };
          }
        }
      }
      setVoteCounts(prev => ({ ...prev, ...counts }));
    };

    if (displayedArticles.length > 0) {
      fetchVoteCounts();
    }
  }, [displayedArticles]);

  const handleVoteUpdate = (postId: string, newCounts: { upvotes: number; downvotes: number }) => {
    console.log('NewsFeed handleVoteUpdate called with:', postId, newCounts)
    console.log('Current voteCounts before update:', voteCounts)
    setVoteCounts(prev => {
      const updated = {
        ...prev,
        [postId]: newCounts
      };
      console.log('Updated voteCounts:', updated)
      return updated;
    });
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);
    
    // Simulate loading delay for better UX
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const nextPage = currentPage + 1;
    const startIndex = currentPage * articlesPerPage;
    const endIndex = startIndex + articlesPerPage;
    const newArticles = articles.slice(startIndex, endIndex);
    
    if (newArticles.length > 0) {
      setDisplayedArticles(prev => [...prev, ...newArticles]);
      setCurrentPage(nextPage);
    }
    
    setLoadingMore(false);
  };

  const hasMoreArticles = displayedArticles.length < articles.length;

  if (loading) return <div>Loading news...</div>;
  if (error) return <div className="text-red-500">Error: {error}</div>;

  return (
    <div className="space-y-6">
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
          onVoteUpdate={handleVoteUpdate}
        />
      ))}
      
      {/* Load More Button */}
      {hasMoreArticles && (
        <div className="flex justify-center pt-8">
          <Button
            onClick={handleLoadMore}
            disabled={loadingMore}
            variant="outline"
            size="lg"
            className="px-8 py-3 text-base font-medium"
          >
            {loadingMore ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading more articles...
              </>
            ) : (
              <>
                Load More Articles
                <span className="ml-2 text-sm text-gray-500">
                  ({articles.length - displayedArticles.length} remaining)
                </span>
              </>
            )}
          </Button>
        </div>
      )}
      
      {/* End of articles message */}
      {!hasMoreArticles && displayedArticles.length > 0 && (
        <div className="text-center py-8">
          <p className="text-gray-500 text-sm">
            You've reached the end of the articles. Check back later for more news or{' '}
            <span className="font-medium text-blue-600">search for articles</span> using the search bar at the top of the page!
          </p>
        </div>
      )}
    </div>
  );
} 