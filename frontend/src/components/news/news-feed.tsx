"use client";
import React, { useEffect, useState } from 'react';
import { NewsCard } from './news-card';

interface Article {
  title: string;
  description: string;
  source: { name: string };
  url: string;
  publishedAt: string;
  id?: string;
}

export function NewsFeed() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchNews = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('http://localhost:3001/api/news');
        if (!res.ok) throw new Error('Failed to fetch news');
        const data = await res.json();
        // Add unique IDs to articles if they don't have them
        const articlesWithIds = (data.articles || []).map((article: Article, index: number) => ({
          ...article,
          id: article.id || `news-${index}-${Date.now()}` // Generate unique ID if none exists
        }));
        setArticles(articlesWithIds);
      } catch (err: any) {
        setError(err.message || 'Unknown error');
      } finally {
        setLoading(false);
      }
    };
    fetchNews();
  }, []);

  if (loading) return <div>Loading news...</div>;
  if (error) return <div className="text-red-500">Error: {error}</div>;

  return (
    <div className="space-y-6">
      {articles.map((article) => (
        <NewsCard
          key={article.id}
          id={article.id}
          title={article.title}
          content={article.description}
          source={article.source.name}
          url={article.url}
          publishedAt={article.publishedAt}
          upvotes={0}
          downvotes={0}
        />
      ))}
    </div>
  );
} 