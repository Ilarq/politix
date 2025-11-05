import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Extract topics/categories from article title and description
function extractTopics(title: string, description: string = ''): string[] {
  const text = `${title} ${description}`.toLowerCase();
  const topics: string[] = [];

  // Sports keywords
  const sportsKeywords = ['sport', 'football', 'basketball', 'soccer', 'baseball', 'hockey', 'tennis', 'golf', 'nfl', 'nba', 'mlb', 'nhl', 'ufc', 'boxing', 'olympics', 'athlete', 'player', 'game', 'match', 'team', 'coach', 'race', 'racing'];
  if (sportsKeywords.some(kw => text.includes(kw))) topics.push('sports');

  // Politics keywords
  const politicsKeywords = ['election', 'vote', 'poll', 'president', 'pm', 'prime minister', 'congress', 'senate', 'house', 'republican', 'democrat', 'political', 'politics', 'policy', 'government', 'modi', 'biden', 'trump', 'campaign', 'ballot', 'voter', 'national security', 'security'];
  if (politicsKeywords.some(kw => text.includes(kw))) topics.push('politics');

  // Technology/AI keywords
  const techKeywords = ['artificial intelligence', 'machine learning', ' ai ', 'chatbot', 'openai', 'gpt', 'neural network', 'algorithm', 'automation', 'robotics', 'tech company', 'silicon valley', 'software', 'hardware', 'computer', 'digital transformation'];
  if (techKeywords.some(kw => text.includes(kw))) topics.push('technology');

  // Entertainment keywords
  const entertainmentKeywords = ['celebrity', 'actor', 'actress', 'movie', 'film', 'tv show', 'television', 'entertainment', 'hollywood', 'netflix', 'disney', 'abc', 'espn', 'youtube'];
  if (entertainmentKeywords.some(kw => text.includes(kw))) topics.push('entertainment');

  // Economy keywords
  const economyKeywords = ['economy', 'economic', 'inflation', 'jobs', 'employment', 'market', 'stocks', 'finance', 'business', 'economy'];
  if (economyKeywords.some(kw => text.includes(kw))) topics.push('economy');

  // Science/Space keywords
  const scienceKeywords = ['space', 'nasa', 'astronomy', 'comet', 'planet', 'mars', 'moon', 'satellite', 'rocket', 'spacecraft', 'solar', 'universe', 'galaxy', 'star'];
  if (scienceKeywords.some(kw => text.includes(kw))) topics.push('science');

  // Climate/Environment keywords
  const climateKeywords = ['climate', 'environment', 'energy', 'green', 'renewable', 'carbon', 'emission'];
  if (climateKeywords.some(kw => text.includes(kw))) topics.push('climate');

  return topics.length > 0 ? topics : ['general'];
}

// Recommendation algorithm: Analyze user interests and recommend articles
export async function GET(request: NextRequest) {
  try {
    // Get user ID
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // Continue with anonymous user
    }

    if (!userId) {
      const { searchParams } = new URL(request.url);
      userId = searchParams.get('userId') || getUserIdFromRequest({});
    }

    // Fetch all articles from news API
    const protocol = request.headers.get('x-forwarded-proto') || 
                     (request.url.startsWith('https') ? 'https' : 'http');
    const host = request.headers.get('host') || 'localhost:3000';
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || `${protocol}://${host}`;
    
    const newsResponse = await fetch(`${baseUrl}/api/news-cache/cached`, {
      cache: 'no-store'
    });
    
    if (!newsResponse.ok) {
      return NextResponse.json({ error: 'Failed to fetch articles' }, { status: 500 });
    }

    const newsData = await newsResponse.json();
    const allArticles = newsData.data?.articles?.filter((a: any) => !a.isMessageCard) || [];

    // If no user or no interests, return general articles
    if (!userId) {
      return NextResponse.json({
        articles: allArticles.slice(0, 20), // Top 20 for anonymous users
        algorithm: 'general',
        reason: 'No user preferences available'
      });
    }

    // Get user's interested articles
    const { data: interests, error: interestsError } = await supabase
      .from('user_interests')
      .select('article_id, article_uuid')
      .eq('user_id', userId)
      .eq('interested', true);

    if (interestsError || !interests || interests.length === 0) {
      return NextResponse.json({
        articles: allArticles.slice(0, 20),
        algorithm: 'general',
        reason: 'No interests tracked yet'
      });
    }

    // Get article details for interested articles
    // First try from database, then fall back to matching with current articles
    const interestedArticleUUIDs = interests.map(i => i.article_uuid);
    const { data: interestedArticles } = await supabase
      .from('articles')
      .select('id, title, content')
      .in('id', interestedArticleUUIDs);

    // Also match interested articles with current articles list by article_id
    const interestedArticleIds = interests.map(i => i.article_id);
    const matchingCurrentArticles = allArticles.filter((a: any) => 
      interestedArticleIds.includes(a.id)
    );

    // Analyze topics from user's interested articles
    const topicScores: Record<string, number> = {};
    
    // Use database articles if available
    if (interestedArticles && interestedArticles.length > 0) {
      interestedArticles.forEach(article => {
        const topics = extractTopics(article.title || '', article.content || '');
        topics.forEach(topic => {
          topicScores[topic] = (topicScores[topic] || 0) + 1;
        });
      });
    }
    
    // Also analyze from current articles that match
    matchingCurrentArticles.forEach((article: any) => {
      const topics = extractTopics(article.title || '', article.description || '');
      topics.forEach(topic => {
        topicScores[topic] = (topicScores[topic] || 0) + 1;
      });
    });

    // Get top 3 preferred topics
    const topTopics = Object.entries(topicScores)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([topic]) => topic);


    // Score and rank all articles based on topic preferences
    const scoredArticles = allArticles.map((article: any) => {
      const articleTopics = extractTopics(article.title || '', article.description || '');
      let score = 0;
      
      // Higher score if article matches preferred topics
      articleTopics.forEach(topic => {
        if (topTopics.includes(topic)) {
          score += topicScores[topic] || 1;
        }
      });
      
      // Bonus for exact topic match
      if (articleTopics.some(t => topTopics.includes(t))) {
        score += 10;
      }

      return { article, score, topics: articleTopics };
    });

    // Sort by score (highest first) and return top recommendations
    const recommendations = scoredArticles
      .sort((a: { article: any; score: number; topics: string[] }, b: { article: any; score: number; topics: string[] }) => b.score - a.score)
      .filter((item: { article: any; score: number; topics: string[] }) => item.score > 0 || topTopics.length === 0) // Only show relevant if we have preferences
      .slice(0, 30) // Top 30 recommendations
      .map((item: { article: any; score: number; topics: string[] }) => item.article);

    // If we don't have enough recommendations, fill with general articles
    if (recommendations.length < 10) {
      const generalArticles = allArticles.filter((a: any) => 
        !recommendations.some((r: any) => r.id === a.id)
      ).slice(0, 10 - recommendations.length);
      recommendations.push(...generalArticles);
    }

    return NextResponse.json({
      articles: recommendations,
      algorithm: 'topic-based',
      preferredTopics: topTopics,
      topicScores,
      reason: `Showing articles matching your interests: ${topTopics.join(', ') || 'general content'}`
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

