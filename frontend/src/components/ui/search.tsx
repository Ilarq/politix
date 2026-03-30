"use client";

import { useState, useEffect } from 'react';
import { Search, X, Clock, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTimeAgo, safeRender } from '@/lib/utils';
import { useRouter } from 'next/navigation';
import { useAuthSafe } from '@/hooks/use-auth-safe';
import { generateApiUserId } from '@/lib/user-id-manager';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons';

interface SearchResult {
  id: string;
  title: string;
  description?: string;
  content?: string;
  source: {
    name: string;
  } | string;
  url: string;
  publishedAt: string;
  comments?: number;
  commentCount?: number;
  upvotes: number;
  downvotes: number;
}

interface SearchProps {
  onClose: () => void;
}

export function SearchModal({ onClose }: SearchProps) {
  // UI State for search functionality
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState<string | null>(null); // Track which article is being navigated to
  const router = useRouter();
  const { isSignedIn, userId: clerkUserId } = useAuthSafe();

  // Reusable function to navigate to discussion (create/join if needed)
  const navigateToDiscussion = async (article: SearchResult, event?: React.MouseEvent) => {
    // Prevent event from bubbling if provided
    if (event) {
      event.stopPropagation();
    }
    
    // Prevent multiple clicks
    if (navigating === article.id) {
      console.log('Already navigating, ignoring click');
      return;
    }
    
    setNavigating(article.id);
    console.log('Navigating to discussion for article:', article.id, article.title);
    
    try {
      // Get user ID for creating/joining discussion
      const userId = generateApiUserId(clerkUserId ?? null, isSignedIn);
      console.log('User ID:', userId);
      
      // First, try to find an existing discussion for this article
      let discussionResponse = await fetch(`/api/discussions/find-by-article?articleId=${encodeURIComponent(article.id)}`);
      console.log('Discussion response status:', discussionResponse.status);
      
      let discussionId = null;
      
      if (discussionResponse.ok) {
        const discussionData = await discussionResponse.json();
        console.log('Discussion data:', discussionData);
        
        if (discussionData.discussion && discussionData.discussion.id) {
          discussionId = discussionData.discussion.id;
          console.log('Found existing discussion:', discussionId);
        }
      }
      
      // If no discussion exists, create one automatically
      if (!discussionId) {
        console.log('No discussion found, creating new one...');
        const sourceName = typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown';
        const discussionContent = article.description || article.title || '';
        
        const createResponse = await fetch('/api/discussions/user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(userId ? { 'x-persistent-user-id': userId } : {})
          },
          body: JSON.stringify({
            title: article.title,
            content: discussionContent,
            articleId: article.id,
            articleUrl: article.url, // Pass the article URL so it can be stored/used
            type: 'user',
            articleSource: sourceName,
            persistentUserId: userId
          })
        });
        
        console.log('Create response status:', createResponse.status);
        
        if (createResponse.ok) {
          const createData = await createResponse.json();
          console.log('Create data:', createData);
          if (createData.discussion && createData.discussion.id) {
            discussionId = createData.discussion.id;
            console.log('Created discussion:', discussionId);
          }
        } else {
          const errorText = await createResponse.text();
          console.error('Failed to create discussion:', errorText);
        }
      }
      
      // If we have a discussion ID, navigate to it
      if (discussionId) {
        // Also join the discussion if user is signed in
        if (userId) {
          try {
            await fetch('/api/discussions/participants', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-persistent-user-id': userId
              },
              body: JSON.stringify({ discussionId })
            });
            console.log('Joined discussion');
          } catch (joinError) {
            // Ignore join errors - user can still view the discussion
            console.error('Error joining discussion:', joinError);
          }
        }
        
        const discussionUrl = `/discussions/${discussionId}`;
        console.log('Navigating to:', discussionUrl);
        // Use window.location for full page navigation to ensure it works
        // Don't call onClose() - let the navigation handle it
        window.location.href = discussionUrl;
      } else {
        // Fallback: navigate to discussions page if creation failed
        const url = `/discussions?article=${encodeURIComponent(article.title)}&id=${article.id}`;
        console.log('Fallback: navigating to:', url);
        // Don't call onClose() - let the navigation handle it
        window.location.href = url;
      }
    } catch (error) {
      console.error('Error creating/joining discussion:', error);
      // Fallback on error
      const url = `/discussions?article=${encodeURIComponent(article.title)}&id=${article.id}`;
      // Don't call onClose() - let the navigation handle it
      window.location.href = url;
    } finally {
      setNavigating(null);
    }
  };

  const handleSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
      
      if (!response.ok) {
        throw new Error(`Search failed with status ${response.status}`);
      }
      
      const data = await response.json();
      
      // Check if rate limited - show friendly message instead of error
      if (data.rateLimited && data.message) {
        setError(null);
        // Don't set results, will show the rate limit message instead
        setResults([]);
        // Store the rate limit message in error state (we'll display it differently)
        setError(data.message);
        return;
      }
      
      // Transform the API response to match our interface
      const transformedResults = (data.results || []).map((result: any) => ({
        id: result.id,
        title: result.title,
        description: result.description,
        content: result.content || result.description,
        source: result.source,
        url: result.url,
        publishedAt: result.publishedAt,
        comments: result.comments || 0,
        commentCount: result.comments || 0,
        upvotes: result.upvotes || 0,
        downvotes: result.downvotes || 0
      }));
      
      setResults(transformedResults);
    } catch (err) {
      setError('Failed to search articles');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(query);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };


  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (query.trim()) {
        handleSearch(query);
      } else {
        setResults([]);
      }
    }, 300); // Debounce search

    return () => clearTimeout(timeoutId);
  }, [query]);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        zIndex: 9999,
        margin: 0,
        padding: 0,
        paddingTop: '10vh'
      }}
      onClick={onClose}
    >
      <div
        className="bg-background border border-border rounded-lg shadow-lg w-full max-w-4xl mx-4 max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Header */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <Search className="w-5 h-5 text-muted-foreground" />
            <form onSubmit={handleSubmit} className="flex-1">
              <Input
                type="text"
                placeholder="Search articles by keywords..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="text-lg"
                autoFocus
              />
            </form>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="p-2"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Search Results */}
        <div className="overflow-y-auto max-h-[60vh]">
          {loading && (
            <div className="p-8 text-center text-muted-foreground">
              <LoadingSpinner size="md" className="mx-auto mb-2" />
              Searching articles...
            </div>
          )}

          {error && (
            <div className={`p-8 text-center ${error.includes('being fetched') || error.includes('check back') ? 'text-blue-600' : 'text-red-500'}`}>
              {error.includes('being fetched') || error.includes('check back') ? (
                <div className="space-y-2">
                  <div className="text-lg font-medium">{error}</div>
                  <div className="text-sm text-muted-foreground">Our news service is temporarily updating. Fresh articles will be available shortly.</div>
                </div>
              ) : (
                error
              )}
            </div>
          )}

          {!loading && !error && results.length === 0 && query && (
            <div className="p-8 text-center text-muted-foreground">
              No articles found for "{query}"
            </div>
          )}

          {!loading && !error && !query && (
            <div className="p-8 text-center text-muted-foreground">
              Start typing to search articles...
            </div>
          )}

          {results.map((article) => (
            <Card 
              key={article.id} 
              className={`m-4 p-4 hover:bg-muted/50 transition-colors ${navigating === article.id ? 'opacity-50 cursor-wait' : 'cursor-pointer'}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                console.log('Card clicked for article:', article.id);
                navigateToDiscussion(article, e);
              }}
            >
              <div className="space-y-3">
                {/* Article Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold leading-tight mb-2">
                      {article.title}
                    </h3>
                    <p className="text-muted-foreground text-sm line-clamp-2">
                      {article.content || article.description || 'No description available'}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown'}
                    </Badge>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {formatTimeAgo(article.publishedAt)}
                    </div>
                  </div>
                </div>

                {/* Article Stats */}
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <MessageCircle className="w-4 h-4" />
                    {article.commentCount} comments
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground tabular-nums">
                    <span className="inline-flex items-center gap-0.5 text-green-600">
                      <VoteUpIcon className="h-2.5 w-2.5 shrink-0" />
                      {article.upvotes ?? 0}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-red-600">
                      <VoteDownIcon className="h-2.5 w-2.5 shrink-0" />
                      {article.downvotes ?? 0}
                    </span>
                  </div>
                </div>

                {/* Article Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(article.url, '_blank');
                    }}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white border-0"
                  >
                    Read Article
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateToDiscussion(article, e);
                    }}
                    className="text-xs"
                  >
                    View Discussion
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Search Footer */}
        <div className="p-4 border-t border-border bg-muted/30">
          <p className="text-xs text-muted-foreground text-center">
            Search through all articles that have appeared on Politix
          </p>
        </div>
      </div>
    </div>
  );
}
