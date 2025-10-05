import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

const CACHE_DURATION = 10 * 60 * 1000; // 10 minutes

export async function GET() {
  try {
    // Check if we have cached most upvoted articles in Supabase
    if (supabase) {
      console.log('Checking for cached most upvoted articles...');
      const { data: cachedData, error } = await supabase
        .from('articles')
        .select('*')
        .eq('title', 'MOST_UPVOTED_CACHE')
        .single();

      if (!error && cachedData) {
        console.log('Found cached most upvoted data:', cachedData);
        const cacheTimestamp = new Date(cachedData.published_at).getTime();
        const now = Date.now();
        const cacheAge = now - cacheTimestamp;
        
        console.log(`Cache age: ${cacheAge}ms, Cache duration: ${CACHE_DURATION}ms`);
        
        // If cache is still fresh, return cached articles
        if (cacheAge < CACHE_DURATION) {
          console.log('Using cached most upvoted articles');
          try {
            const cachedArticles = JSON.parse(cachedData.content || '[]');
            return NextResponse.json({
              success: true,
              articles: cachedArticles,
              cached: true,
              cacheAge: cacheAge,
              nextRefresh: new Date(cacheTimestamp + CACHE_DURATION).toISOString()
            });
          } catch (parseError) {
            console.error('Error parsing cached most upvoted articles:', parseError);
          }
        } else {
          console.log('Cache expired, fetching new most upvoted articles');
        }
      } else {
        console.log('No cached most upvoted data found or error:', error);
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
      throw new Error(`NewsAPI error: ${response.status} ${response.statusText}`);
    }

    const newsData = await response.json();
    
    // Get top 50 articles and simulate upvotes based on engagement metrics
    const articlesWithUpvotes = newsData.articles
      .filter((article: any) => article.title && article.url && article.publishedAt)
      .slice(0, 50)
      .map((article: any, index: number) => {
        // Generate consistent ID based on article content
        const articleHash = crypto.createHash('md5').update(article.title + article.url).digest('base64').substring(0, 16).replace(/[^a-zA-Z0-9]/g, '');
        
        // Simulate realistic upvotes based on article position and random factors
        const baseUpvotes = Math.max(0, 50 - index); // Higher position = more upvotes
        const randomFactor = Math.floor(Math.random() * 20) - 10; // -10 to +10 random
        const engagementBonus = article.description && article.description.length > 100 ? 5 : 0;
        const upvotes = Math.max(0, baseUpvotes + randomFactor + engagementBonus);
        
        // Simulate some downvotes (typically 10-30% of upvotes)
        const downvotes = Math.floor(upvotes * (0.1 + Math.random() * 0.2));
        
        return {
          id: `news-${articleHash}-${index}`,
          title: article.title,
          description: article.description || 'No description available',
          source: { name: article.source.name },
          url: article.url,
          publishedAt: article.publishedAt,
          category: 'politics',
          imageUrl: article.urlToImage,
          upvotes: upvotes,
          downvotes: downvotes,
          totalVotes: upvotes + downvotes,
          comments: Math.floor(Math.random() * 50), // Random comment count
          userVote: null,
          lastUpdated: new Date(),
          votePercentage: upvotes + downvotes > 0 ? Math.round((upvotes / (upvotes + downvotes)) * 100) : 0
        };
      });

    // Sort by upvotes (highest first) and take top 3
    const top3MostUpvoted = articlesWithUpvotes
      .sort((a: any, b: any) => b.upvotes - a.upvotes)
      .slice(0, 3);

    // Cache the results in Supabase
    if (supabase) {
      console.log('Caching most upvoted articles in Supabase...');
      // Generate a proper UUID for the cache entry
      const cacheHash = crypto.createHash('md5').update('most-upvoted-cache').digest('hex');
      const cacheId = `${cacheHash.substring(0, 8)}-${cacheHash.substring(8, 12)}-${cacheHash.substring(12, 16)}-${cacheHash.substring(16, 20)}-${cacheHash.substring(20, 32)}`;
      
      const { error: upsertError } = await supabase
        .from('articles')
        .upsert({
          id: cacheId,
          title: 'MOST_UPVOTED_CACHE',
          content: JSON.stringify(top3MostUpvoted),
          source: 'Politix',
          url: '#most-upvoted-cache',
          published_at: new Date().toISOString()
        });

      if (upsertError) {
        console.error('Error caching most upvoted articles:', upsertError);
      } else {
        console.log('Successfully cached most upvoted articles');
      }
    }

    return NextResponse.json({
      success: true,
      articles: top3MostUpvoted,
      cached: false,
      cacheAge: 0,
      nextRefresh: new Date(Date.now() + CACHE_DURATION).toISOString()
    });
  } catch (error) {
    console.error('Error fetching most upvoted articles:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch most upvoted articles' 
    }, { status: 500 });
  }
}
