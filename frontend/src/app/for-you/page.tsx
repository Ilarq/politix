"use client";

import { useState, useEffect } from 'react';
import { NewsFeed } from '@/components/news/news-feed';
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { generateApiUserId } from '@/lib/user-id-manager';
import { Sparkles } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

export default function ForYouPage() {
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [algorithmInfo, setAlgorithmInfo] = useState<string>('');
  const [preferredTopics, setPreferredTopics] = useState<string[]>([]);
  const [removingTopic, setRemovingTopic] = useState<string | null>(null);
  const { isSignedIn } = useAuthSafe();
  const { user } = useUserSafe();

  useEffect(() => {
    loadRecommendations();
  }, [isSignedIn, user?.id]);

  const loadRecommendations = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const userId = user?.id || generateApiUserId(user?.id, isSignedIn);
      
      const response = await fetch(`/api/for-you/recommendations?userId=${userId}`, {
        cache: 'no-store'
      });

      if (!response.ok) {
        throw new Error('Failed to fetch recommendations');
      }

      const data = await response.json();
      setArticles(data.articles || []);
      setAlgorithmInfo(data.reason || data.algorithm || '');
      setPreferredTopics(data.preferredTopics || []);
    } catch (err) {
      setError('Failed to load recommendations');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveInterest = async (topic: string) => {
    if (!isSignedIn || removingTopic === topic) return;
    
    setRemovingTopic(topic);
    
    try {
      const userId = user?.id || generateApiUserId(user?.id, isSignedIn);
      
      // Remove all interested articles that match this topic
      const response = await fetch('/api/user-interests/remove-topic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId,
          topic,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to remove interest');
      }

      // Remove from local state
      setPreferredTopics(prev => prev.filter(t => t !== topic));
      
      // Reload recommendations with updated interests
      await loadRecommendations();
    } catch (err) {
      // Optionally show an error toast here
    } finally {
      setRemovingTopic(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Sparkles className="w-8 h-8 text-primary" />
            <h1 className="text-4xl font-bold">For You</h1>
          </div>
          <p className="text-muted-foreground mb-4">
            {algorithmInfo || 'Personalized articles based on your interests'}
          </p>
          
          {/* Your Interests - Badge List */}
          {preferredTopics.length > 0 && (
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-muted-foreground mb-2">Your Interests:</h2>
              <div className="flex flex-wrap gap-2">
                {preferredTopics.map((topic) => (
                  <div
                    key={topic}
                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary rounded-full text-sm font-medium border border-primary/20"
                  >
                    <span className="capitalize">{topic}</span>
                    <button
                      onClick={() => handleRemoveInterest(topic)}
                      disabled={removingTopic === topic}
                      className="ml-1 hover:bg-primary/20 rounded-full p-0.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title={`Remove ${topic} interest`}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <LoadingSpinner size="xl" className="mx-auto mb-4" />
              <p className="text-muted-foreground">Finding articles you'll love...</p>
            </div>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <p className="text-red-500 mb-4">{error}</p>
            <button
              onClick={loadRecommendations}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
            >
              Try Again
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div className="text-center py-20">
            <Sparkles className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h2 className="text-2xl font-semibold mb-2">No recommendations yet</h2>
            <p className="text-muted-foreground mb-6">
              Start marking articles as "Interested" on the home page to get personalized recommendations!
            </p>
            <a
              href="/"
              className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              Go to Home
            </a>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <p className="text-sm text-muted-foreground">
                Showing {articles.length} personalized article{articles.length !== 1 ? 's' : ''}
              </p>
            </div>
            <NewsFeed articles={articles} loading={false} error={null} />
          </>
        )}
      </div>
    </div>
  );
}

