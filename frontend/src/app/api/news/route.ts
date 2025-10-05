import { NextResponse } from 'next/server';
import { articleStorage } from '@/lib/article-storage';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

const CACHE_DURATION = 2 * 60 * 60 * 1000; // 2 hours cache duration

export async function GET() {
  try {
    // First, check if we have cached articles in Supabase
    if (supabase) {
      console.log('Checking for cached news articles...');
      const { data: cachedData, error } = await supabase
        .from('articles')
        .select('*')
        .eq('title', 'NEWS_FEED_CACHE')
        .single();

      if (!error && cachedData) {
        console.log('Found cached news data');
        const cacheTimestamp = new Date(cachedData.published_at).getTime();
        const now = Date.now();
        const cacheAge = now - cacheTimestamp;
        
        console.log(`News cache age: ${Math.round(cacheAge / 1000 / 60)} minutes`);
        
        // If cache is still fresh (less than 2 hours), return cached articles
        if (cacheAge < CACHE_DURATION) {
          console.log('Using cached news articles');
          try {
            const cachedArticles = JSON.parse(cachedData.content || '[]');
            return NextResponse.json({
              status: 'ok',
              totalResults: cachedArticles.length,
              articles: cachedArticles,
              source: 'Cached NewsAPI.org',
              cached: true,
              cacheAge: Math.round(cacheAge / 1000 / 60)
            });
          } catch (parseError) {
            console.error('Error parsing cached news articles:', parseError);
          }
        } else {
          console.log('News cache expired, attempting to fetch fresh articles');
        }
      } else {
        console.log('No cached news data found or error:', error);
      }
    }

    const newsApiKey = process.env.NEWS_API_KEY;
    
    if (!newsApiKey) {
      console.warn('NEWS_API_KEY not configured');
      return NextResponse.json({
        status: 'error',
        totalResults: 0,
        articles: [],
        error: 'News API key not configured'
      });
    }

    // Fetch real news from NewsAPI.org
    const params = new URLSearchParams({
      q: 'president OR politics OR government OR congress OR senate OR election OR policy',
      language: 'en',
      sortBy: 'publishedAt',
      pageSize: '50',
    });
    
    const response = await fetch(`https://newsapi.org/v2/everything?${params.toString()}`, {
      method: 'GET',
      headers: {
        'X-API-Key': newsApiKey,
      },
    });

    if (!response.ok) {
      console.error(`NewsAPI error: ${response.status} ${response.statusText}`);
      return NextResponse.json({
        status: 'error',
        totalResults: 0,
        articles: [],
        error: `NewsAPI error: ${response.status} ${response.statusText}`
      });
    }

    const newsData = await response.json();

    // Transform the data to match our frontend format
    const transformedArticles = newsData.articles
      .filter((article: any) => article.title && article.url && article.publishedAt)
      .map((article: any, index: number) => {
        // Create a consistent ID based on article content (same as posts API)
        const articleHash = Buffer.from(article.title + article.url).toString('base64').substring(0, 16).replace(/[^a-zA-Z0-9]/g, '');
        const articleId = `news-${articleHash}-${index}`;
        const transformedArticle = {
          id: articleId,
          title: article.title,
          description: article.description || 'No description available',
          source: { name: article.source.name },
          url: article.url,
          publishedAt: article.publishedAt,
          category: 'politics',
          imageUrl: article.urlToImage,
          // Store additional data for posts API
          content: article.description || article.title,
          newsSource: article.source.name,
          newsUrl: article.url,
          createdAt: article.publishedAt
        };
        
        // Store in articles cache for posts API
        articleStorage.set(articleId, transformedArticle);
        console.log(`Cached article ${articleId}:`, transformedArticle.title);
        
        return transformedArticle;
      });

    // Cache the fresh articles in Supabase for future use
    if (supabase && transformedArticles.length > 0) {
      console.log('Caching fresh news articles in Supabase...');
      // Generate a proper UUID for the cache entry
      const cacheHash = crypto.createHash('md5').update('news-feed-cache').digest('hex');
      const cacheId = `${cacheHash.substring(0, 8)}-${cacheHash.substring(8, 12)}-${cacheHash.substring(12, 16)}-${cacheHash.substring(16, 20)}-${cacheHash.substring(20, 32)}`;
      
      const { error: upsertError } = await supabase
        .from('articles')
        .upsert({
          id: cacheId,
          title: 'NEWS_FEED_CACHE',
          content: JSON.stringify(transformedArticles),
          source: 'Politix',
          url: '#news-feed-cache',
          published_at: new Date().toISOString()
        });

      if (upsertError) {
        console.error('Error caching news articles:', upsertError);
      } else {
        console.log(`Successfully cached ${transformedArticles.length} news articles`);
      }
    }

    return NextResponse.json({
      status: 'ok',
      totalResults: transformedArticles.length,
      articles: transformedArticles,
      source: 'NewsAPI.org',
      cached: false
    });

  } catch (error) {
    console.error('Error fetching news:', error);
    
    // If API fails, try to return cached articles as fallback
    if (supabase) {
      console.log('API failed, attempting to use cached articles as fallback...');
      try {
        const { data: cachedData, error: cacheError } = await supabase
          .from('articles')
          .select('*')
          .eq('title', 'NEWS_FEED_CACHE')
          .single();

        if (!cacheError && cachedData) {
          console.log('Using cached articles as fallback due to API failure');
          const cachedArticles = JSON.parse(cachedData.content || '[]');
          return NextResponse.json({
            status: 'ok',
            totalResults: cachedArticles.length,
            articles: cachedArticles,
            source: 'Cached NewsAPI.org (Fallback)',
            cached: true,
            fallback: true,
            error: `API failed: ${error instanceof Error ? error.message : 'Unknown error'}`
          });
        }
      } catch (fallbackError) {
        console.error('Error retrieving cached articles for fallback:', fallbackError);
      }
    }
    
    // Return error if real API fails and no cached data available
    return NextResponse.json({
      status: 'error',
      totalResults: 0,
      articles: [],
      error: `Failed to fetch news: ${error instanceof Error ? error.message : 'Unknown error'}`
    });
  }
}