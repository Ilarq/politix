import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase } from '@/lib/supabase';

const CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

export async function GET() {
  try {
    // Check if we have cached articles in Supabase
    if (supabase) {
      const { data: cachedData, error } = await supabase
        .from('articles')
        .select('*')
        .eq('title', 'TOP3_CACHE')
        .single();

      if (!error && cachedData) {
        const cacheTimestamp = new Date(cachedData.published_at).getTime();
        const now = Date.now();
        const cacheAge = now - cacheTimestamp;
        
        // If cache is still fresh, return cached articles
        if (cacheAge < CACHE_DURATION) {
          try {
            const cachedArticles = JSON.parse(cachedData.content || '[]');
            return NextResponse.json({
              success: true,
              articles: cachedArticles
            });
          } catch (parseError) {
            console.error('Error parsing cached articles:', parseError);
          }
        }
      }
    }

    // Fetch real news articles from NewsAPI
    const newsApiKey = process.env.NEWS_API_KEY;
    
    if (!newsApiKey) {
      return NextResponse.json({ 
        success: false, 
        error: 'News API key not configured' 
      }, { status: 500 });
    }

    const params = new URLSearchParams({
      q: 'politics OR government OR election OR policy OR congress OR senate OR president',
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
      // If rate limited, return cached data if available, otherwise return error
      if (response.status === 429 && supabase) {
        const { data: cachedData, error } = await supabase
          .from('articles')
          .select('*')
          .eq('title', 'TOP3_CACHE')
          .single();

        if (!error && cachedData) {
          try {
            const cachedArticles = JSON.parse(cachedData.content || '[]');
            return NextResponse.json({
              success: true,
              articles: cachedArticles,
              cached: true,
              message: 'Using cached data due to rate limiting'
            });
          } catch (parseError) {
            console.error('Error parsing cached articles:', parseError);
          }
        }
      }
      
      return NextResponse.json({ 
        success: false, 
        error: `NewsAPI error: ${response.status} ${response.statusText}` 
      }, { status: response.status });
    }

    const newsData = await response.json();
    
    // Get top 3 articles with consistent IDs based on content
    const top3Articles = newsData.articles
      .filter((article: any) => article.title && article.url && article.publishedAt)
      .slice(0, 3)
      .map((article: any, index: number) => {
        // Generate consistent ID based on article content
        const articleHash = crypto.createHash('md5').update(article.title + article.url).digest('base64').substring(0, 16).replace(/[^a-zA-Z0-9]/g, '');
        
        return {
          id: `news-${articleHash}-${index}`,
          title: article.title,
          description: article.description || 'No description available',
          source: { name: article.source.name },
          url: article.url,
          publishedAt: article.publishedAt,
          category: 'politics',
          imageUrl: article.urlToImage,
          upvotes: 0,
          downvotes: 0,
          totalVotes: 0,
          comments: 0,
          userVote: null,
          lastUpdated: new Date(),
          votePercentage: 0
        };
      });

    // Cache the results in Supabase
    if (supabase) {
      // Generate a proper UUID for the cache entry
      const cacheHash = crypto.createHash('md5').update('top3-cache').digest('hex');
      const cacheId = `${cacheHash.substring(0, 8)}-${cacheHash.substring(8, 12)}-${cacheHash.substring(12, 16)}-${cacheHash.substring(16, 20)}-${cacheHash.substring(20, 32)}`;
      
      const { error: upsertError } = await supabase
        .from('articles')
        .upsert({
          id: cacheId,
          title: 'TOP3_CACHE',
          content: JSON.stringify(top3Articles),
          source: 'Politix',
          url: '#top3-cache',
          published_at: new Date().toISOString()
        });

      if (upsertError) {
        console.error('Error caching top 3 articles:', upsertError);
      }
    }

    return NextResponse.json({
      success: true,
      articles: top3Articles
    });
  } catch (error) {
    console.error('Error fetching top 3 articles:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch top 3 articles' 
    }, { status: 500 });
  }
}
