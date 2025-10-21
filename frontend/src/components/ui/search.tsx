"use client";

import { useState, useEffect } from 'react';
import { Search, X, Clock, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTimeAgo, safeRender } from '@/lib/utils';
import { useRouter } from 'next/navigation';

interface SearchResult {
  id: string;
  title: string;
  content: string;
  source: string;
  url: string;
  publishedAt: string;
  commentCount: number;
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
  const router = useRouter();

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
        throw new Error('Search failed');
      }
      const data = await response.json();
      setResults(data.results || []);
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

  const handleArticleClick = (article: SearchResult) => {
    // Navigate to discussions page with article context
    router.push(`/discussions?article=${encodeURIComponent(article.title)}&id=${article.id}`);
    onClose(); // Close the search modal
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
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
              Searching articles...
            </div>
          )}

          {error && (
            <div className="p-8 text-center text-red-500">
              {error}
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
              className="m-4 p-4 hover:bg-muted/50 transition-colors cursor-pointer"
              onClick={() => handleArticleClick(article)}
            >
              <div className="space-y-3">
                {/* Article Header */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold leading-tight mb-2">
                      {article.title}
                    </h3>
                    <p className="text-muted-foreground text-sm line-clamp-2">
                      {article.content}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge variant="secondary" className="text-xs">
                      {safeRender(article.source)}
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
                  <div className="flex items-center gap-2">
                    <span className="text-green-600">↑ {article.upvotes}</span>
                    <span className="text-red-600">↓ {article.downvotes}</span>
                  </div>
                </div>

                {/* Article Actions */}
                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <Button
                    size="sm"
                    variant="default"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(article.url, '_blank');
                    }}
                    className="text-xs bg-primary text-primary-foreground hover:bg-primary/90"
                  >
                    Read Article
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      window.location.href = `/discussions?article=${encodeURIComponent(article.title)}&id=${article.id}`;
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
