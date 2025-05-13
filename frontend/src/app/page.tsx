"use client";
import { UserButton } from '@clerk/nextjs'
import Link from 'next/link'
import { NewsFeed } from '@/components/news/news-feed'
import React, { useEffect, useState } from 'react';

interface Article {
  title: string;
  publishedAt: string;
}

function formatDateNoSeconds(dateString: string) {
  const date = new Date(dateString);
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
  const [latestNews, setLatestNews] = useState<Article[]>([]);

  useEffect(() => {
    fetch('http://localhost:3001/api/news')
      .then((res) => res.json())
      .then((data) => {
        setLatestNews((data.articles || []).slice(0, 2));
      });
  }, []);

  return (
    <main className="min-h-screen bg-background flex flex-col items-center">
      <div className="flex flex-col items-center w-full max-w-4xl mx-auto">
        <section className="mb-12 w-full">
          <h1 className="text-4xl font-bold mb-4 text-center">Welcome to Politix</h1>
          <p className="text-lg text-muted-foreground text-center">
            Engage with political discourse, track presidential approval ratings, and stay informed about current events.
          </p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12 w-full">
          {/* Current President Approval Card */}
          <div className="bg-card rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">Current Approval Rating</h2>
            <div className="text-4xl font-bold text-primary mb-2">65%</div>
            <p className="text-muted-foreground">Based on community votes</p>
          </div>

          {/* Latest News Card (dynamic) */}
          <div className="bg-card rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">Latest News</h2>
            <div className="space-y-4">
              {latestNews.length === 0 && <div className="text-muted-foreground">No news found.</div>}
              {latestNews.map((article) => (
                <div className="border-b pb-4" key={article.title}>
                  <h3 className="font-medium">{article.title}</h3>
                  <p className="text-sm text-muted-foreground">{formatDateNoSeconds(article.publishedAt)}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Trending Discussions Card */}
          <div className="bg-card rounded-lg shadow-lg p-6">
            <h2 className="text-2xl font-semibold mb-4">Trending Discussions</h2>
            <div className="space-y-4">
              <div className="border-b pb-4">
                <h3 className="font-medium">Economic Policy Debate</h3>
                <p className="text-sm text-muted-foreground">245 comments</p>
              </div>
              <div className="border-b pb-4">
                <h3 className="font-medium">Foreign Relations Discussion</h3>
                <p className="text-sm text-muted-foreground">189 comments</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full max-w-4xl mx-auto">
        <NewsFeed />
      </div>

      <nav className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="text-2xl font-bold text-primary">
            Politix
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/news" className="text-foreground hover:text-primary transition-colors">
              News
            </Link>
            <Link href="/presidents" className="text-foreground hover:text-primary transition-colors">
              Presidents
            </Link>
            <Link href="/discussions" className="text-foreground hover:text-primary transition-colors">
              Discussions
            </Link>
            <UserButton afterSignOutUrl="/" />
          </div>
        </div>
      </nav>
    </main>
  )
} 