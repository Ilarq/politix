import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Extract topics from article title and description (same logic as recommendations API)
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

// POST: Remove a topic from user interests
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { topic } = body;

    if (!topic) {
      return NextResponse.json({ error: 'Topic is required' }, { status: 400 });
    }

    // Get user ID
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // Continue with anonymous user
    }

    if (!userId) {
      userId = getUserIdFromRequest(body);
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 401 });
    }

    // Get all user's interested articles
    const { data: interests, error: interestsError } = await supabase
      .from('user_interests')
      .select('article_id, article_uuid')
      .eq('user_id', userId)
      .eq('interested', true);

    if (interestsError || !interests || interests.length === 0) {
      return NextResponse.json({ success: true, removed: 0 });
    }

    // Get article details for interested articles
    const interestedArticleUUIDs = interests.map(i => i.article_uuid);
    const { data: interestedArticles } = await supabase
      .from('articles')
      .select('id, title, content')
      .in('id', interestedArticleUUIDs);

    let removedCount = 0;

    // Remove interests for articles that match the topic
    if (interestedArticles && interestedArticles.length > 0) {
      for (const article of interestedArticles) {
        const articleTopics = extractTopics(article.title || '', article.content || '');
        if (articleTopics.includes(topic.toLowerCase())) {
          // Remove this interest
          const articleUUID = article.id;
          const { error: deleteError } = await supabase
            .from('user_interests')
            .delete()
            .eq('user_id', userId)
            .eq('article_uuid', articleUUID)
            .eq('interested', true);
          
          if (!deleteError) {
            removedCount++;
          }
        }
      }
    }

    return NextResponse.json({ 
      success: true, 
      removed: removedCount,
      message: `Removed ${removedCount} article interest${removedCount !== 1 ? 's' : ''} related to ${topic}`
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}






