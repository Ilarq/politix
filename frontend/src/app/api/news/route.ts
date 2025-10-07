import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

// Cache duration: 5 minutes to ensure fresh news
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes in milliseconds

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

export async function GET(request: Request) {
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get('force') === 'true';
  try {
    const gnewsApiKey = process.env.GNEWS_API_KEY;
    
    console.log('GNews API Key check:', {
      hasKey: !!gnewsApiKey,
      keyLength: gnewsApiKey?.length || 0,
      keyPrefix: gnewsApiKey?.substring(0, 8) || 'none',
      environment: process.env.NODE_ENV
    });
    
    if (!gnewsApiKey) {
      console.error('GNews API key not configured');
      return NextResponse.json({ 
        error: 'News service not configured',
        debug: {
          hasKey: false,
          environment: process.env.NODE_ENV,
          allEnvKeys: Object.keys(process.env).filter(key => key.includes('GNEWS') || key.includes('NEWS'))
        }
      }, { status: 500 });
    }

    if (!supabase) {
      console.error('Supabase not configured');
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // Check for cached news articles first (unless force refresh)
    let cachedData = null;
    if (!forceRefresh) {
      console.log('Checking for cached news articles...');
      const { data, error: cacheError } = await supabase
        .from('articles')
        .select('*')
        .eq('title', 'NEWS_CACHE')
        .single();

      if (!cacheError && data) {
        cachedData = data;
        const cacheAge = Date.now() - new Date(cachedData.published_at).getTime();
        console.log(`Cache age: ${cacheAge}ms, Cache duration: ${CACHE_DURATION}ms`);
        
        if (cacheAge < CACHE_DURATION) {
          console.log('Serving cached news articles');
          const cachedArticles = JSON.parse(cachedData.content || '[]');
          return NextResponse.json({
            status: 'ok',
            totalResults: cachedArticles.length,
            articles: cachedArticles,
            source: 'Cached GNews API',
            cached: true,
            cacheAge: Math.round(cacheAge / 1000 / 60)
          });
        } else {
          console.log('Cache expired, fetching new articles');
        }
      } else {
        console.log('No cached news data found or error:', cacheError);
      }
    } else {
      console.log('Force refresh requested, skipping cache check');
    }

    // Fetch new articles from GNews API (25 articles every 10 minutes)
    console.log('Fetching new articles from GNews API...');
    const gnewsUrl = `https://gnews.io/api/v4/top-headlines?category=politics&lang=en&country=us&max=25&apikey=${gnewsApiKey}`;
    
    const response = await fetch(gnewsUrl, {
      headers: {
        'User-Agent': 'Politix/1.0',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`GNews API error: ${response.status} ${response.statusText}`, errorText);
      console.error('GNews API URL:', gnewsUrl.replace(gnewsApiKey, 'HIDDEN_KEY'));
      
      // If we have cached data (even if expired), serve it as fallback
      if (cachedData) {
        console.log('Serving expired cached data as fallback due to API error');
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          status: 'ok',
          totalResults: cachedArticles.length,
          articles: cachedArticles,
          source: 'Cached GNews API (Fallback)',
          cached: true,
          fallback: true,
          error: `GNews API error: ${response.status} ${response.statusText}`,
          cacheAge: Math.round((Date.now() - new Date(cachedData.published_at).getTime()) / 1000 / 60)
        });
      }
      
      return NextResponse.json({ 
        error: `GNews API error: ${response.status} ${response.statusText}`,
        details: errorText
      }, { status: response.status });
    }

    const data = await response.json();
    console.log(`GNews API returned ${data.articles?.length || 0} articles`);

    if (!data.articles || data.articles.length === 0) {
      console.log('No articles returned from GNews API');
      
      // If we have cached data (even if expired), serve it as fallback
      if (cachedData) {
        console.log('Serving expired cached data as fallback');
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          status: 'ok',
          totalResults: cachedArticles.length,
          articles: cachedArticles,
          source: 'Cached GNews API (Fallback)',
          cached: true,
          fallback: true
        });
      }
      
      return NextResponse.json({ 
        error: 'No articles available' 
      }, { status: 404 });
    }

    // Process articles
    const processedArticles = data.articles.map((article: any, index: number) => {
      const articleId = generateArticleId(article.title, article.url);
      const sanitizedId = sanitizeArticleHash(articleId);
      
      return {
        id: sanitizedId,
        title: article.title || 'No title',
        description: article.description || 'No description available',
        source: {
          name: article.source?.name || 'Unknown Source'
        },
        url: article.url || '#',
        publishedAt: article.publishedAt || new Date().toISOString(),
        category: 'politics',
        imageUrl: article.image || null,
        upvotes: 0,
        downvotes: 0,
        totalVotes: 0,
        comments: 0,
        userVote: null,
        lastUpdated: new Date().toISOString(),
        votePercentage: 0,
        // Store additional data for posts API compatibility
        content: article.description || article.title,
        newsSource: article.source?.name || 'Unknown Source',
        newsUrl: article.url || '#',
        createdAt: article.publishedAt || new Date().toISOString()
      };
    });

    // Store articles in database for caching and individual access
    console.log('Storing articles in database...');
    for (const article of processedArticles) {
      try {
        await supabase
          .from('articles')
          .upsert({
            id: article.id,
            title: article.title,
            content: article.description,
            source: article.source.name,
            url: article.url,
            published_at: article.publishedAt,
            description: article.description,
            category: article.category,
            image_url: article.imageUrl,
            upvotes: article.upvotes,
            downvotes: article.downvotes,
            comments: article.comments
          });
      } catch (error) {
        console.error(`Error storing article ${article.id}:`, error);
      }
    }

    // Cache the processed articles
    console.log('Caching processed articles...');
    const cacheId = crypto.createHash('md5').update('news-cache').digest('hex');
    const cacheData = {
      id: cacheId,
      title: 'NEWS_CACHE',
      content: JSON.stringify(processedArticles),
      source: 'GNews API',
      url: '#news-cache',
      published_at: new Date().toISOString()
    };

    await supabase
      .from('articles')
      .upsert(cacheData);

    console.log(`Successfully processed and cached ${processedArticles.length} articles`);
    return NextResponse.json({
      status: 'ok',
      totalResults: processedArticles.length,
      articles: processedArticles,
      source: 'GNews API',
      cached: false
    });

  } catch (error) {
    console.error('Error fetching news:', error);
    
    // Try to serve cached data as fallback
    try {
      if (supabase) {
        const { data: cachedData } = await supabase
          .from('articles')
          .select('content')
          .eq('title', 'NEWS_CACHE')
          .single();
        
        if (cachedData) {
          console.log('Serving cached data as error fallback');
          const cachedArticles = JSON.parse(cachedData.content || '[]');
          return NextResponse.json({
            status: 'ok',
            totalResults: cachedArticles.length,
            articles: cachedArticles,
            source: 'Cached GNews API (Error Fallback)',
            cached: true,
            fallback: true,
            error: `API error: ${error instanceof Error ? error.message : 'Unknown error'}`
          });
        }
      }
    } catch (fallbackError) {
      console.error('Fallback cache error:', fallbackError);
    }
    
    return NextResponse.json({ 
      error: 'Failed to fetch news articles' 
    }, { status: 500 });
  }
}