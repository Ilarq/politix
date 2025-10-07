import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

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
        console.log('Cache expired, fetching new articles');
      }
    } else {
      console.log('No cached most upvoted data found or error:', cacheError);
    }

    // Fetch new articles from GNews API
    console.log('Fetching new articles from GNews API for most upvoted...');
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
          cached: true,
          fallback: true
        });
      }
      
      return NextResponse.json({ 
        error: `GNews API error: ${response.status} ${response.statusText}` 
      }, { status: response.status });
    }

    const data = await response.json();
    console.log(`GNews API returned ${data.articles?.length || 0} articles for most upvoted`);

    if (!data.articles || data.articles.length === 0) {
      console.log('No articles returned from GNews API for most upvoted');
      
      // If we have cached data (even if expired), serve it as fallback
      if (cachedData) {
        console.log('Serving expired cached data as fallback');
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          success: true,
          articles: cachedArticles,
          cached: true,
          fallback: true
        });
      }
      
      return NextResponse.json({ 
        error: 'No articles available' 
      }, { status: 404 });
    }

    // Process articles and simulate upvotes based on position and randomness
    const processedArticles = data.articles.map((article: any, index: number) => {
      const articleId = generateArticleId(article.title, article.url);
      const sanitizedId = sanitizeArticleHash(articleId);
      
      // Simulate upvotes based on article position and some randomness
      const baseUpvotes = Math.max(50 - (index * 5), 10); // Higher position = more upvotes
      const randomFactor = Math.floor(Math.random() * 20) + 1; // Add some randomness
      const upvotes = baseUpvotes + randomFactor;
      const downvotes = Math.floor(Math.random() * 10) + 1;
      const comments = Math.floor(Math.random() * 15) + 1;
      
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
        upvotes: upvotes,
        downvotes: downvotes,
        totalVotes: upvotes + downvotes,
        comments: comments,
        userVote: null,
        lastUpdated: new Date().toISOString(),
        votePercentage: Math.round((upvotes / (upvotes + downvotes)) * 100)
      };
    });

    // Sort by upvotes (highest first)
    processedArticles.sort((a: any, b: any) => b.upvotes - a.upvotes);

    // Store articles in database for caching and individual access
    console.log('Storing most upvoted articles in database...');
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
        console.error(`Error storing most upvoted article ${article.id}:`, error);
      }
    }

    // Cache the processed most upvoted articles
    console.log('Caching processed most upvoted articles...');
    const cacheId = crypto.createHash('md5').update('most-upvoted-cache').digest('hex');
    const cacheData = {
      id: cacheId,
      title: 'MOST_UPVOTED_CACHE',
      content: JSON.stringify(processedArticles),
      source: 'GNews API',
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