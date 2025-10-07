import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase } from '@/lib/supabase';

// Cache duration: 10 minutes (600 seconds) to match main news feed
const CACHE_DURATION = 10 * 60 * 1000; // 10 minutes in milliseconds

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
    const gnewsApiKey = process.env.GNEWS_API_KEY;
    
    if (!gnewsApiKey) {
      console.error('GNews API key not configured');
      return NextResponse.json({ 
        error: 'News service not configured' 
      }, { status: 500 });
    }

    if (!supabase) {
      console.error('Supabase not configured');
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // Check for cached Top 3 articles
    console.log('Checking for cached Top 3 articles...');
    const { data: cachedData, error: cacheError } = await supabase
      .from('articles')
      .select('*')
      .eq('title', 'TOP3_CACHE')
      .single();

    if (!cacheError && cachedData) {
      const cacheAge = Date.now() - new Date(cachedData.published_at).getTime();
      console.log(`Cache age: ${cacheAge}ms, Cache duration: ${CACHE_DURATION}ms`);
      
      if (cacheAge < CACHE_DURATION) {
        console.log('Serving cached Top 3 articles');
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          success: true,
          articles: cachedArticles
        });
      } else {
        console.log('Cache expired, fetching new articles');
      }
    } else {
      console.log('No cached Top 3 data found or error:', cacheError);
    }

    // Fetch new articles from GNews API
    console.log('Fetching new articles from GNews API for Top 3...');
    const gnewsUrl = `https://gnews.io/api/v4/top-headlines?category=politics&lang=en&country=us&max=25&apikey=${gnewsApiKey}`;
    
    const response = await fetch(gnewsUrl, {
      headers: {
        'User-Agent': 'Politix/1.0',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`GNews API error: ${response.status} ${response.statusText}`, errorText);
      
      // If we have cached data (even if expired), serve it as fallback
      if (cachedData) {
        console.log('Serving expired cached data as fallback');
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          success: true,
          articles: cachedArticles,
          fallback: true
        });
      }
      
      return NextResponse.json({ 
        error: `GNews API error: ${response.status} ${response.statusText}` 
      }, { status: response.status });
    }

    const data = await response.json();
    console.log(`GNews API returned ${data.articles?.length || 0} articles for Top 3`);

    if (!data.articles || data.articles.length === 0) {
      console.log('No articles returned from GNews API for Top 3');
      
      // If we have cached data (even if expired), serve it as fallback
      if (cachedData) {
        console.log('Serving expired cached data as fallback');
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          success: true,
          articles: cachedArticles,
          fallback: true
        });
      }
      
      return NextResponse.json({ 
        error: 'No articles available' 
      }, { status: 404 });
    }

    // Take first 3 articles for Top 3
    const top3Articles = data.articles.slice(0, 3);

    // Process articles
    const processedArticles = top3Articles.map((article: any, index: number) => {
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
        votePercentage: 0
      };
    });

    // Store articles in database for caching and individual access
    console.log('Storing Top 3 articles in database...');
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
        console.error(`Error storing Top 3 article ${article.id}:`, error);
      }
    }

    // Cache the processed Top 3 articles
    console.log('Caching processed Top 3 articles...');
    const cacheId = crypto.createHash('md5').update('top3-cache').digest('hex');
    const cacheData = {
      id: cacheId,
      title: 'TOP3_CACHE',
      content: JSON.stringify(processedArticles),
      source: 'GNews API',
      url: '#top3-cache',
      published_at: new Date().toISOString()
    };

    await supabase
      .from('articles')
      .upsert(cacheData);

    console.log(`Successfully processed and cached ${processedArticles.length} Top 3 articles`);
    return NextResponse.json({
      success: true,
      articles: processedArticles
    });

  } catch (error) {
    console.error('Error fetching Top 3 articles:', error);
    
    // Try to serve cached data as fallback
    try {
      if (supabase) {
        const { data: cachedData } = await supabase
          .from('articles')
          .select('content')
          .eq('title', 'TOP3_CACHE')
          .single();
        
        if (cachedData) {
          console.log('Serving cached Top 3 data as error fallback');
          const cachedArticles = JSON.parse(cachedData.content || '[]');
          return NextResponse.json({
            success: true,
            articles: cachedArticles,
            fallback: true
          });
        }
      }
    } catch (fallbackError) {
      console.error('Fallback cache error:', fallbackError);
    }
    
    return NextResponse.json({ 
      error: 'Failed to fetch Top 3 articles' 
    }, { status: 500 });
  }
}