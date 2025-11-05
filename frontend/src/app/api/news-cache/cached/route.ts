import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// 30 minutes in milliseconds
const REFRESH_INTERVAL_MS = 30 * 60 * 1000;
// Maximum API calls per 30-minute window
const MAX_CALLS_PER_WINDOW = 10;

export async function GET() {
  try {
    // Check if we should fetch new articles (global timer check)
    let shouldFetch = false;
    let lastFetchTime: string | null = null;
    let callCount = 0;
    let windowStartTime: string | null = null;
    
    // Try to get last fetch time from Supabase
    if (supabase) {
      try {
        // Check if news_cache_metadata table exists and get fetch info
        const { data: metadata, error: metadataError } = await supabase
          .from('news_cache_metadata')
          .select('last_fetch_time, call_count, window_start_time')
          .eq('id', 'global')
          .single();
        
        if (!metadataError && metadata) {
          lastFetchTime = metadata.last_fetch_time;
          callCount = metadata.call_count || 0;
          windowStartTime = metadata.window_start_time || null;
          
          const now = Date.now();
          
          // Check if we're in a new 30-minute window
          if (windowStartTime) {
            const windowStart = new Date(windowStartTime).getTime();
            const windowElapsed = now - windowStart;
            
            if (windowElapsed >= REFRESH_INTERVAL_MS) {
              // New window - can fetch (reset will happen when we actually fetch)
              shouldFetch = true;
            } else {
              // Same window - only fetch if we haven't fetched yet (callCount === 0)
              // Otherwise, always use cache to prevent fetches on every page refresh
              shouldFetch = callCount === 0;
            }
          } else {
            // No window start time - start fresh (first fetch ever)
            windowStartTime = new Date().toISOString();
            shouldFetch = true;
          }
          
          if (!lastFetchTime) {
            lastFetchTime = new Date().toISOString();
          }
        } else {
          // No previous fetch recorded, should fetch (first time)
          lastFetchTime = new Date().toISOString();
          windowStartTime = new Date().toISOString();
          shouldFetch = true;
        }
      } catch (error) {
        // Table might not exist, continue with fetch
        lastFetchTime = new Date().toISOString();
        windowStartTime = new Date().toISOString();
        shouldFetch = true;
      }
    } else {
      // No Supabase, always fetch (fallback)
      lastFetchTime = new Date().toISOString();
      windowStartTime = new Date().toISOString();
      shouldFetch = true;
    }
    
    // If we shouldn't fetch, return cached articles from Supabase
    if (!shouldFetch && supabase && lastFetchTime) {
      try {
        const { data: cachedArticles, error: cacheError } = await supabase
          .from('articles')
          .select('*')
          .not('title', 'eq', 'NEWS_CACHE')
          .not('title', 'like', '%_CACHE')
          .order('published_at', { ascending: false })
          .limit(200);
        
        if (!cacheError && cachedArticles && cachedArticles.length > 0) {
          const articles = cachedArticles.map((article: any) => ({
            id: article.id,
            title: article.title,
            description: article.description || article.content,
            url: article.url,
            source: typeof article.source === 'string' ? { name: article.source } : article.source,
            publishedAt: article.published_at || article.publishedAt,
            imageUrl: article.image_url,
            category: article.category || 'politics'
          }));
          
          // Get the actual next fetch time from database (global timestamp)
          let globalNextFetchTime: string;
          
          // Re-query to get the most up-to-date next_fetch_time
          const { data: currentMetadata } = await supabase
            .from('news_cache_metadata')
            .select('next_fetch_time, window_start_time')
            .eq('id', 'global')
            .single();
          
          if (currentMetadata?.next_fetch_time) {
            globalNextFetchTime = currentMetadata.next_fetch_time;
          } else if (currentMetadata?.window_start_time) {
            // Calculate from window start time if next_fetch_time not available
            globalNextFetchTime = new Date(new Date(currentMetadata.window_start_time).getTime() + REFRESH_INTERVAL_MS).toISOString();
          } else if (windowStartTime) {
            // Fallback to windowStartTime we have
            globalNextFetchTime = new Date(new Date(windowStartTime).getTime() + REFRESH_INTERVAL_MS).toISOString();
          } else {
            // Last resort fallback
            globalNextFetchTime = new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString();
          }
          
          return NextResponse.json({
            success: true,
            data: {
              articles: articles,
              status: 'ok',
              totalResults: articles.length,
              source: 'Cached Articles',
              cached: true
            },
            lastFetchTime: lastFetchTime,
            nextFetchTime: globalNextFetchTime,
            isCached: true
          });
        }
      } catch (error) {
        // If cache retrieval fails, proceed with fetch
      }
    }
    
    const articles: any[] = [];
    
    // Fetch from GNews API with simple queries
    const gnewsApiKey = process.env.GNEWS_API_KEY;
    
    if (!gnewsApiKey) {
      // Return test data so the page doesn't break
      const testArticles = [
        {
          id: 'test-1',
          title: 'Test Article - GNews API Key Not Configured',
          description: 'Please configure GNEWS_API_KEY in Vercel environment variables',
          url: 'https://vercel.com',
          source: 'GNews',
          publishedAt: new Date().toISOString(),
          category: 'politics'
        }
      ];
      return NextResponse.json({
        success: true,
        data: { articles: testArticles, status: 'ok', totalResults: 1 },
        error: 'GNews API key not configured'
      });
    }
    
    // Try fetching with the API key to test
    const testUrl = `https://gnews.io/api/v4/search?q=politics&lang=en&sortby=publishedAt&max=10&apikey=${gnewsApiKey}`;
    
    // Test the API key first
    try {
      const testResponse = await fetch(testUrl, {
        headers: { 'User-Agent': 'Politix/1.0' },
        cache: 'no-store'
      });
      
      if (testResponse.ok) {
        const testData = await testResponse.json();
      } else {
        const errorText = await testResponse.text();
        
        // If we hit rate limit, return a message card
        if (testResponse.status === 403 && errorText.includes('request limit')) {
          const messageCard = [
            {
              id: 'rate-limit-message',
              title: 'We are currently fetching more articles for user convenience, check back soon!',
              description: 'Our news service is temporarily updating. Fresh articles will be available shortly.',
              url: '#',
              source: 'Politix News',
              publishedAt: new Date().toISOString(),
              category: 'general',
              isMessageCard: true
            }
          ];
          
          // Try to get last fetch time even when rate limited
          let rateLimitedFetchTime = new Date().toISOString();
          let rateLimitedWindowStart = new Date().toISOString();
          let rateLimitedNextFetch = new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString();
          
          if (supabase) {
            try {
              const { data: existingMetadata } = await supabase
                .from('news_cache_metadata')
                .select('last_fetch_time, window_start_time, next_fetch_time')
                .eq('id', 'global')
                .single();
              
              if (existingMetadata) {
                if (existingMetadata.last_fetch_time) {
                  rateLimitedFetchTime = existingMetadata.last_fetch_time;
                }
                // Prioritize next_fetch_time from database (most accurate global timestamp)
                if (existingMetadata.next_fetch_time) {
                  rateLimitedNextFetch = existingMetadata.next_fetch_time;
                } else if (existingMetadata.window_start_time) {
                  rateLimitedWindowStart = existingMetadata.window_start_time;
                  rateLimitedNextFetch = new Date(new Date(rateLimitedWindowStart).getTime() + REFRESH_INTERVAL_MS).toISOString();
                }
              }
            } catch (error) {
              // Use current time if metadata doesn't exist
            }
          }
          
          return NextResponse.json({
            success: true,
            data: {
              articles: messageCard,
              status: 'ok',
              totalResults: messageCard.length,
              source: 'Message Card (Rate Limited)',
              cached: false,
              error: 'GNews API rate limit reached, showing message card'
            },
            lastUpdated: rateLimitedFetchTime,
            lastFetchTime: rateLimitedFetchTime,
            nextFetchTime: rateLimitedNextFetch,
            totalArticles: messageCard.length,
            isUpdating: false,
            nextUpdate: rateLimitedNextFetch,
            sources: ['GNews API (Rate Limited)'],
            isOverdue: false
          });
        }
        
        return NextResponse.json({
          success: true,
          data: {
            articles: [],
            status: 'error',
            totalResults: 0,
            source: 'GNews API (Test Failed)',
            cached: false,
            error: `API test failed: ${testResponse.status} - ${errorText.substring(0, 200)}`
          },
          lastUpdated: new Date().toISOString(),
          totalArticles: 0,
          isUpdating: false,
          nextUpdate: new Date(Date.now() + 7 * 60 * 1000).toISOString(),
          sources: ['GNews API'],
          isOverdue: false
        });
      }
    } catch (error) {
      return NextResponse.json({
        success: true,
        data: {
          articles: [],
          status: 'error',
          totalResults: 0,
          source: 'GNews API (Test Error)',
          cached: false,
          error: `API test error: ${error instanceof Error ? error.message : 'Unknown error'}`
        },
        lastUpdated: new Date().toISOString(),
        totalArticles: 0,
        isUpdating: false,
        nextUpdate: new Date(Date.now() + 7 * 60 * 1000).toISOString(),
        sources: ['GNews API'],
        isOverdue: false
      });
    }
    
    // Fetch from multiple sources to get diverse content
    // 1. Get top headlines (general news) - using max=100 to get more articles
    const headlinesUrl = `https://gnews.io/api/v4/top-headlines?lang=en&max=100&apikey=${gnewsApiKey}`;
    
    try {
      const response = await fetch(headlinesUrl, {
        headers: { 'User-Agent': 'Politix/1.0' },
        cache: 'no-store'
      });
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.articles && data.articles.length > 0) {
          articles.push(...data.articles.map((article: any) => ({
            ...article,
            source: typeof article.source === 'string' ? article.source : article.source?.name || 'GNews',
            id: article.id || article.url || `${article.title}-${Date.now()}`,
            imageUrl: article.image || article.urlToImage || null
          })));
        } else {
        }
      } else {
        const errorText = await response.text();
      }
    } catch (error) {
    }
    
    // 2. Get sports articles - using max=100 to get more articles
    const sportsUrl = `https://gnews.io/api/v4/search?q=sports&lang=en&max=100&apikey=${gnewsApiKey}`;
    
    try {
      const response = await fetch(sportsUrl, {
        headers: { 'User-Agent': 'Politix/1.0' },
        cache: 'no-store'
      });
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.articles && data.articles.length > 0) {
          articles.push(...data.articles.map((article: any) => ({
            ...article,
            source: typeof article.source === 'string' ? article.source : article.source?.name || 'GNews',
            id: article.id || article.url || `${article.title}-${Date.now()}`,
            imageUrl: article.image || article.urlToImage || null
          })));
        }
      }
    } catch (error) {
    }
    
    // 3. Get politics articles - using max=100 to get more articles
    const politicsUrl = `https://gnews.io/api/v4/search?q=politics&lang=en&max=100&apikey=${gnewsApiKey}`;
    
    try {
      const response = await fetch(politicsUrl, {
        headers: { 'User-Agent': 'Politix/1.0' },
        cache: 'no-store'
      });
      
      if (response.ok) {
        const data = await response.json();
        
        if (data.articles && data.articles.length > 0) {
          articles.push(...data.articles.map((article: any) => ({
            ...article,
            source: typeof article.source === 'string' ? article.source : article.source?.name || 'GNews',
            id: article.id || article.url || `${article.title}-${Date.now()}`,
            imageUrl: article.image || article.urlToImage || null
          })));
        } else {
        }
      } else {
        const errorText = await response.text();
      }
    } catch (error) {
    }
    
    
    // DISABLED NewsAPI - using only GNews for maximum article fetch
    
    // Remove duplicates based on title
    const uniqueArticles = articles.filter((article, index, self) => 
      index === self.findIndex(a => a.title === article.title)
    );
    
    // Store articles in Supabase for caching
    if (supabase && uniqueArticles.length > 0) {
      try {
        for (const article of uniqueArticles) {
          await supabase
            .from('articles')
            .upsert({
              id: article.id || article.url || `${article.title}-${Date.now()}`,
              title: article.title,
              description: article.description,
              content: article.description,
              source: typeof article.source === 'string' ? article.source : article.source?.name || 'GNews',
              url: article.url,
              published_at: article.publishedAt,
              image_url: article.imageUrl || article.image || article.urlToImage,
              category: article.category || 'politics',
              upvotes: 0,
              downvotes: 0,
              comments: 0
            }, {
              onConflict: 'id'
            });
        }
      } catch (error) {
        // Continue even if storage fails
      }
    }
    
    // Update last fetch time and call count in Supabase
    const currentFetchTime = new Date().toISOString();
    
    // Increment call count if we're in the same window, otherwise reset
    const now = Date.now();
    let newCallCount = 1;
    let newWindowStartTime = windowStartTime || currentFetchTime;
    let calculatedNextFetchTime: number;
    
    if (windowStartTime) {
      const windowStart = new Date(windowStartTime).getTime();
      const windowElapsed = now - windowStart;
      
      if (windowElapsed >= REFRESH_INTERVAL_MS) {
        // New window - reset counter and set new window
        newCallCount = 1;
        newWindowStartTime = currentFetchTime;
        calculatedNextFetchTime = new Date(currentFetchTime).getTime() + REFRESH_INTERVAL_MS;
      } else {
        // Same window - increment counter, next fetch time is window start + interval
        newCallCount = (callCount || 0) + 1;
        calculatedNextFetchTime = new Date(windowStartTime).getTime() + REFRESH_INTERVAL_MS;
      }
    } else {
      // First fetch - set window start to now
      newWindowStartTime = currentFetchTime;
      calculatedNextFetchTime = new Date(currentFetchTime).getTime() + REFRESH_INTERVAL_MS;
    }
    
    const nextFetchTimeISO = new Date(calculatedNextFetchTime).toISOString();
    
    if (supabase) {
      try {
        // Upsert the global metadata with the correct next fetch time based on window
        await supabase
          .from('news_cache_metadata')
          .upsert({
            id: 'global',
            last_fetch_time: currentFetchTime,
            next_fetch_time: nextFetchTimeISO,
            call_count: newCallCount,
            window_start_time: newWindowStartTime,
            updated_at: currentFetchTime
          }, {
            onConflict: 'id'
          });
      } catch (error) {
        // Continue even if metadata update fails (table might not exist yet)
      }
    }
    
    return NextResponse.json({
      success: true,
      data: {
        articles: uniqueArticles,
        status: 'ok',
        totalResults: uniqueArticles.length,
        source: 'Direct API Calls (All Sources)',
        cached: false
      },
      lastUpdated: currentFetchTime,
      lastFetchTime: currentFetchTime,
      nextFetchTime: nextFetchTimeISO,
      totalArticles: uniqueArticles.length,
      isUpdating: false,
      nextUpdate: nextFetchTimeISO,
      sources: ['GNews API'],
      isOverdue: false
    });
  } catch (error: any) {
    // Try to get last fetch time even on error - use database global timestamp
    let errorFetchTime = new Date().toISOString();
    let errorWindowStart = new Date().toISOString();
    let errorNextFetch = new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString();
    
    if (supabase) {
      try {
        const { data: existingMetadata } = await supabase
          .from('news_cache_metadata')
          .select('last_fetch_time, window_start_time, next_fetch_time')
          .eq('id', 'global')
          .single();
        
        if (existingMetadata) {
          if (existingMetadata.last_fetch_time) {
            errorFetchTime = existingMetadata.last_fetch_time;
          }
          // Prioritize next_fetch_time from database (most accurate)
          if (existingMetadata.next_fetch_time) {
            errorNextFetch = existingMetadata.next_fetch_time;
          } else if (existingMetadata.window_start_time) {
            errorWindowStart = existingMetadata.window_start_time;
            errorNextFetch = new Date(new Date(errorWindowStart).getTime() + REFRESH_INTERVAL_MS).toISOString();
          }
        }
      } catch (err) {
        // Use current time if metadata doesn't exist
      }
    }
    
    // Return empty array if no articles were fetched
    return NextResponse.json({
      success: true,
      data: {
        articles: [],
        status: 'ok',
        totalResults: 0,
        source: 'GNews API (Error)',
        cached: false
      },
      lastUpdated: errorFetchTime,
      lastFetchTime: errorFetchTime,
      nextFetchTime: errorNextFetch,
      totalArticles: 0,
      isUpdating: false,
      nextUpdate: errorNextFetch,
      sources: ['GNews API'],
      isOverdue: false,
      error: error.message || 'Failed to fetch news'
    });
  }
}

