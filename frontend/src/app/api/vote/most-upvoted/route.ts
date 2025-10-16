import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

// Cache duration: 20 seconds for testing
const CACHE_DURATION = 20 * 1000; // 20 seconds in milliseconds

// Generate consistent article ID
function generateArticleId(title: string, url: string): string {
  const combined = `${title}-${url}`;
  const hash = crypto.createHash('md5').update(combined).digest('hex');
  return `news-${hash.substring(0, 16).toUpperCase()}`;
}

// Sanitize article hash for database storage
function sanitizeArticleHash(hash: string): string {
  return hash.replace(/[^a-zA-Z0-9]/g, '');
}

export async function GET() {
  try {
    if (!supabase) {
      console.error('Supabase not configured');
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // Check for cached most upvoted articles
    console.log('Checking for cached most upvoted articles...');
    const { data: cachedData, error: cacheError } = await supabase
      .from('articles')
      .select('*')
      .eq('title', 'MOST_UPVOTED_CACHE')
      .single();

    if (!cacheError && cachedData) {
      const cacheAge = Date.now() - new Date(cachedData.published_at).getTime();
      console.log(`Cache age: ${cacheAge}ms, Cache duration: ${CACHE_DURATION}ms`);
      
      if (cacheAge < CACHE_DURATION) {
        console.log('Serving cached most upvoted articles');
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          success: true,
          articles: cachedArticles,
          cached: true,
          cacheAge: cacheAge,
          nextRefresh: new Date(new Date(cachedData.published_at).getTime() + CACHE_DURATION).toISOString()
        });
      } else {
        console.log('Cache expired, fetching articles with most votes');
      }
    } else {
      console.log('No cached most upvoted data found or error:', cacheError);
    }

    // Get articles with the most upvotes from the article_votes table
    console.log('Fetching articles with most upvotes from database...');
    
    // First, get all votes from article_votes table
    const { data: voteData, error: voteError } = await supabase
      .from('article_votes')
      .select('article_id, vote_value');

    if (voteError) {
      console.error('Error fetching vote data:', voteError);
      return NextResponse.json({ 
        error: 'Failed to fetch vote data' 
      }, { status: 500 });
    }

    if (!voteData || voteData.length === 0) {
      console.log('No votes found in database');
      return NextResponse.json({
        success: true,
        articles: [],
        cached: false,
        nextRefresh: new Date(Date.now() + CACHE_DURATION).toISOString()
      });
    }

    // Group votes by article and calculate counts
    const articleVoteMap = new Map();
    
    voteData.forEach((vote: any) => {
      const articleId = vote.article_id;
      
      if (!articleVoteMap.has(articleId)) {
        articleVoteMap.set(articleId, {
          id: articleId,
          title: 'Loading...',
          description: 'Loading article details...',
          source: {
            name: 'Unknown Source'
          },
          url: '#',
          publishedAt: new Date().toISOString(),
          category: 'politics',
          imageUrl: null,
          upvotes: 0,
          downvotes: 0,
          totalVotes: 0,
          comments: 0,
          userVote: null,
          lastUpdated: new Date().toISOString(),
          votePercentage: 0
        });
      }
      
      const articleData = articleVoteMap.get(articleId);
      if (vote.vote_value === 1) {
        articleData.upvotes++;
      } else if (vote.vote_value === -1) {
        articleData.downvotes++;
      }
      articleData.totalVotes = articleData.upvotes + articleData.downvotes;
      articleData.votePercentage = articleData.totalVotes > 0 
        ? Math.round((articleData.upvotes / articleData.totalVotes) * 100) 
        : 0;
    });

    // Get article details for each voted article
    const articleIds = Array.from(articleVoteMap.keys());
    console.log('Looking for article details for IDs:', articleIds);
    
    // Fetch article details from database
    let articlesData: any[] = [];
    try {
      const { data, error } = await supabase
        .from('articles')
        .select('id, title, content, source, url, published_at')
        .in('id', articleIds);
      
      if (error) {
        console.log('Error fetching article details:', error.message);
      } else {
        articlesData = data || [];
        console.log('Found article details:', articlesData.length, 'articles');
      }
    } catch (err) {
      console.log('Exception fetching article details:', err);
    }

    // Update article details for articles that were found
    articlesData.forEach((article: any) => {
      if (articleVoteMap.has(article.id)) {
        const articleData = articleVoteMap.get(article.id);
        articleData.title = article.title || 'No title';
        articleData.description = article.content || 'No description available';
        articleData.source = {
          name: article.source || 'Unknown Source'
        };
        articleData.url = article.url || '#';
        articleData.publishedAt = article.published_at || new Date().toISOString();
      }
    });

    // For articles without details, try to fetch from news API as fallback
    const articlesWithoutDetails = Array.from(articleVoteMap.entries())
      .filter(([_, articleData]) => articleData.title === 'Loading...')
      .map(([articleId, _]) => articleId);

    if (articlesWithoutDetails.length > 0) {
      console.log('Attempting to fetch missing articles from news API...');
      try {
        const newsResponse = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/news`);
        if (newsResponse.ok) {
          const newsData = await newsResponse.json();
          const newsArticles = newsData.articles || [];
          
          articlesWithoutDetails.forEach(articleId => {
            const foundArticle = newsArticles.find((a: any) => a.id === articleId);
            if (foundArticle && articleVoteMap.has(articleId)) {
              const articleData = articleVoteMap.get(articleId);
              articleData.title = foundArticle.title || 'No title';
              articleData.description = foundArticle.description || 'No description available';
              articleData.source = { name: foundArticle.source?.name || 'Unknown Source' };
              articleData.url = foundArticle.url || '#';
              articleData.publishedAt = foundArticle.publishedAt || new Date().toISOString();
            }
          });
        }
      } catch (err) {
        console.log('Error fetching from news API:', err);
      }
    }

    // Final fallback for any remaining articles without details
    articleVoteMap.forEach((articleData, articleId) => {
      if (articleData.title === 'Loading...') {
        // Only handle news articles (IDs starting with "news")
        if (articleId.startsWith('news')) {
          // Extract a meaningful part of the ID for the title
          const idPart = articleId.substring(4, 12);
          articleData.title = `Breaking News: ${idPart}`;
          articleData.description = 'This article has received significant votes from the community';
          articleData.source = { name: 'Community Voted' };
          articleData.url = '#';
        }
        // Skip non-news articles (discussions) - they won't be included in the final results
      }
    });

    // Filter to only include news articles (IDs starting with "news")
    const newsArticles = Array.from(articleVoteMap.entries())
      .filter(([articleId, _]) => articleId.startsWith('news'))
      .map(([_, articleData]) => articleData);

    // Convert to array and sort by upvotes (highest first)
    const processedArticles = newsArticles
      .sort((a: any, b: any) => b.upvotes - a.upvotes)
      .slice(0, 25); // Get top 25 articles

    console.log(`Found ${processedArticles.length} articles with votes`);

    // Get comment counts for each article
    for (const article of processedArticles) {
      try {
        const { count: commentCount, error: commentError } = await supabase
          .from('comments')
          .select('*', { count: 'exact', head: true })
          .eq('article_id', article.id);
        
        if (!commentError && commentCount !== null) {
          article.comments = commentCount;
        }
      } catch (error) {
        console.error(`Error fetching comment count for article ${article.id}:`, error);
      }
    }

    // Cache the processed most upvoted articles
    console.log('Caching processed most upvoted articles...');
    const cacheId = crypto.createHash('md5').update('most-upvoted-cache').digest('hex');
    const cacheData = {
      id: cacheId,
      title: 'MOST_UPVOTED_CACHE',
      content: JSON.stringify(processedArticles),
      source: 'Database Votes',
      url: '#most-upvoted-cache',
      published_at: new Date().toISOString()
    };

    await supabase
      .from('articles')
      .upsert(cacheData);

    console.log(`Successfully processed and cached ${processedArticles.length} most upvoted articles`);
    return NextResponse.json({
      success: true,
      articles: processedArticles,
      cached: false,
      nextRefresh: new Date(Date.now() + CACHE_DURATION).toISOString()
    });

  } catch (error) {
    console.error('Error fetching most upvoted articles:', error);
    
    // Try to serve cached data as fallback
    try {
      if (supabase) {
        const { data: cachedData } = await supabase
          .from('articles')
          .select('content')
          .eq('title', 'MOST_UPVOTED_CACHE')
          .single();
        
        if (cachedData) {
          console.log('Serving cached most upvoted data as error fallback');
          const cachedArticles = JSON.parse(cachedData.content || '[]');
          return NextResponse.json({
            success: true,
            articles: cachedArticles,
            cached: true,
            fallback: true
          });
        }
      }
    } catch (fallbackError) {
      console.error('Fallback cache error:', fallbackError);
    }
    
    return NextResponse.json({ 
      error: 'Failed to fetch most upvoted articles' 
    }, { status: 500 });
  }
}