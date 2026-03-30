import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { buildGnewsTopHeadlinesUrl } from '@/lib/gnews-config';
import { filterFeedArticles } from '@/lib/article-filters';

export const dynamic = 'force-dynamic';

// Shorter window in dev so localhost isn’t stuck on months-old Supabase rows between GNews pulls
const REFRESH_INTERVAL_MS =
  process.env.NODE_ENV === 'development' ? 5 * 60 * 1000 : 30 * 60 * 1000;

const fetchOptionsGnews = {
  headers: { 'User-Agent': 'Politix/1.0' },
  cache: 'no-store' as RequestCache,
};

/** Map GNews article to our shape */
function mapGnewsArticle(article: any) {
  return {
    ...article,
    source: typeof article.source === 'string' ? article.source : article.source?.name || 'GNews',
    id: article.id || article.url || `${article.title}-${Date.now()}`,
    imageUrl: article.image || article.urlToImage || null,
  };
}

/** Upsert one article: full row first, then legacy columns if PostgREST rejects unknown fields. */
async function upsertArticleRow(supabaseWrite: any, article: any) {
  const id = article.id || article.url || `${article.title}-${Date.now()}`;
  const source =
    typeof article.source === 'string'
      ? article.source
      : article.source?.name || 'GNews';
  const publishedAt = article.publishedAt;
  const description = article.description;
  const fullRow = {
    id,
    title: article.title,
    description,
    content: description,
    source,
    url: article.url,
    published_at: publishedAt,
    image_url: article.imageUrl || article.image || article.urlToImage,
    category: article.category || 'politics',
    upvotes: 0,
    downvotes: 0,
    comments: 0,
  };
  const { error } = await supabaseWrite.from('articles').upsert(fullRow, { onConflict: 'id' });
  if (!error) return;
  if (process.env.NODE_ENV === 'development') {
    console.warn('[news-cache] article upsert failed (retrying minimal columns):', error.message);
  }
  const minimalRow = {
    id,
    title: article.title,
    content: description,
    source,
    url: article.url,
    published_at: publishedAt,
  };
  const { error: err2 } = await supabaseWrite.from('articles').upsert(minimalRow, { onConflict: 'id' });
  if (err2 && process.env.NODE_ENV === 'development') {
    console.warn('[news-cache] article minimal upsert failed:', err2.message);
  }
}

async function upsertNewsCacheMetadataRow(supabaseWrite: any, row: Record<string, unknown>) {
  const { error } = await supabaseWrite.from('news_cache_metadata').upsert(row, { onConflict: 'id' });
  if (!error) return;
  if (process.env.NODE_ENV === 'development') {
    console.warn('[news-cache] news_cache_metadata upsert failed (retrying base columns):', error.message);
  }
  const minimal = {
    id: 'global',
    last_fetch_time: row.last_fetch_time,
    next_fetch_time: row.next_fetch_time,
  };
  const { error: err2 } = await supabaseWrite.from('news_cache_metadata').upsert(minimal, { onConflict: 'id' });
  if (err2 && process.env.NODE_ENV === 'development') {
    console.warn('[news-cache] news_cache_metadata minimal upsert failed:', err2.message);
  }
}

/** Persist articles + metadata (shared by main GET and background refresh). Uses service role when available. */
async function upsertArticlesAndUpdateMetadata(
  supabaseWrite: any,
  uniqueArticles: any[],
  windowStartTime: string | null,
  callCount: number,
  refreshIntervalMs: number
) {
  const currentFetchTime = new Date().toISOString();
  if (uniqueArticles.length > 0 && supabaseWrite) {
    for (const article of uniqueArticles) {
      await upsertArticleRow(supabaseWrite, article);
    }
  }

  const now = Date.now();
  let newCallCount = 1;
  let newWindowStartTime = windowStartTime || currentFetchTime;
  let calculatedNextFetchTime: number;

  if (windowStartTime) {
    const windowStart = new Date(windowStartTime).getTime();
    const windowElapsed = now - windowStart;
    if (windowElapsed >= refreshIntervalMs) {
      newCallCount = 1;
      newWindowStartTime = currentFetchTime;
      calculatedNextFetchTime = new Date(currentFetchTime).getTime() + refreshIntervalMs;
    } else {
      newCallCount = (callCount || 0) + 1;
      calculatedNextFetchTime = new Date(windowStartTime).getTime() + refreshIntervalMs;
    }
  } else {
    newWindowStartTime = currentFetchTime;
    calculatedNextFetchTime = new Date(currentFetchTime).getTime() + refreshIntervalMs;
  }

  const nextFetchTimeISO = new Date(calculatedNextFetchTime).toISOString();

  if (supabaseWrite) {
    await upsertNewsCacheMetadataRow(supabaseWrite, {
      id: 'global',
      last_fetch_time: currentFetchTime,
      next_fetch_time: nextFetchTimeISO,
      call_count: newCallCount,
      window_start_time: newWindowStartTime,
      updated_at: currentFetchTime,
    });
  }
}

/**
 * When we return cached rows immediately, this actually updates Supabase so the next
 * request (and other clients) see fresh headlines. Previously this was a no-op.
 */
async function fetchFreshArticlesInBackground(
  supabaseRead: any,
  supabaseWrite: any,
  gnewsApiKey: string,
  refreshIntervalMs: number
) {
  try {
    const headlinesResponse = await fetch(
      buildGnewsTopHeadlinesUrl(gnewsApiKey),
      fetchOptionsGnews
    );

    if (!headlinesResponse.ok) {
      const errText = await headlinesResponse.text().catch(() => '');
      if (process.env.NODE_ENV === 'development') {
        console.warn(
          '[news-cache] GNews background fetch failed:',
          headlinesResponse.status,
          errText.slice(0, 200)
        );
      }
      return;
    }

    const data = await headlinesResponse.json();
    if (!data.articles?.length) {
      if (process.env.NODE_ENV === 'development') {
        console.warn(
          '[news-cache] GNews returned no articles',
          data?.errors ? JSON.stringify(data.errors).slice(0, 200) : ''
        );
      }
      return;
    }

    const articles = data.articles.map(mapGnewsArticle);
    const uniqueArticles = articles.filter(
      (article: any, index: number, self: any[]) =>
        index === self.findIndex((a: any) => a.title === article.title)
    );

    if (uniqueArticles.length === 0 || !supabaseWrite) {
      return;
    }

    let callCount = 0;
    let windowStartTime: string | null = null;
    try {
      const { data: meta } = await (supabaseRead || supabaseWrite)
        .from('news_cache_metadata')
        .select('*')
        .eq('id', 'global')
        .single();
      if (meta) {
        callCount = meta.call_count ?? 0;
        windowStartTime = meta.window_start_time ?? null;
      }
    } catch {
      // ignore
    }

    await upsertArticlesAndUpdateMetadata(
      supabaseWrite,
      uniqueArticles,
      windowStartTime,
      callCount,
      refreshIntervalMs
    );
  } catch {
    // background — fail silently
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);
/** Writes must bypass RLS (local dev uses Clerk, not Supabase JWT). */
const supabaseWrite = supabaseAdmin ?? supabase;

// Maximum API calls per 30-minute window (reserved for future rate caps)
const MAX_CALLS_PER_WINDOW = 10;

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const forceRefresh = url.searchParams.get('force') === 'true' || url.searchParams.get('refresh') === 'true';
    
    // Load global metadata once — force refresh must NOT reset window/call_count or we break scheduling
    let shouldFetch = false;
    let lastFetchTime: string | null = null;
    let callCount = 0;
    let windowStartTime: string | null = null;

    if (supabase) {
      try {
        const { data: metadata, error: metadataError } = await supabase
          .from('news_cache_metadata')
          .select('*')
          .eq('id', 'global')
          .single();

        if (!metadataError && metadata) {
          lastFetchTime = metadata.last_fetch_time;
          callCount = metadata.call_count ?? 0;
          windowStartTime = metadata.window_start_time ?? null;
        }
      } catch {
        // table may not exist
      }
    }

    if (forceRefresh) {
      shouldFetch = true;
    } else if (!supabase) {
      lastFetchTime = new Date().toISOString();
      windowStartTime = new Date().toISOString();
      shouldFetch = true;
    } else {
      try {
        const now = Date.now();
        if (windowStartTime) {
          const windowStart = new Date(windowStartTime).getTime();
          const windowElapsed = now - windowStart;
          if (windowElapsed >= REFRESH_INTERVAL_MS) {
            shouldFetch = true;
          } else {
            shouldFetch = callCount === 0;
          }
        } else {
          windowStartTime = new Date().toISOString();
          shouldFetch = true;
        }
        if (!lastFetchTime) {
          lastFetchTime = new Date().toISOString();
        }
      } catch {
        lastFetchTime = new Date().toISOString();
        windowStartTime = new Date().toISOString();
        shouldFetch = true;
      }
    }
    
    // Always try to return cached articles first for fast response, then fetch fresh in background
    const gnewsApiKey = process.env.GNEWS_API_KEY;
    if (
      process.env.NODE_ENV === 'development' &&
      gnewsApiKey &&
      !supabaseAdmin
    ) {
      console.warn(
        '[news-cache] Add SUPABASE_SERVICE_ROLE_KEY to frontend/.env.local so GNews results can be written to Supabase (anon key is blocked by RLS).'
      );
    }
    let cachedArticles: any[] = [];
    
    if (supabase) {
      try {
        const { data: cached, error: cacheError } = await supabase
          .from('articles')
          .select('*')
          .not('title', 'eq', 'NEWS_CACHE')
          .not('title', 'like', '%_CACHE')
          .not('title', 'like', 'Discussion for %')
          .order('published_at', { ascending: false })
          .limit(200);
        
        if (!cacheError && cached && cached.length > 0) {
          cachedArticles = filterFeedArticles(
            cached.map((article: any) => ({
              id: article.id,
              title: article.title,
              description: article.description || article.content,
              url: article.url,
              source: typeof article.source === 'string' ? { name: article.source } : article.source,
              publishedAt: article.published_at || article.publishedAt,
              imageUrl: article.image_url,
              category: article.category || 'politics'
            }))
          );
          
          // Get the actual next fetch time from database (global timestamp)
          let globalNextFetchTime: string;
          
          // Re-query to get the most up-to-date next_fetch_time
          const { data: currentMetadata } = await supabase
            .from('news_cache_metadata')
            .select('*')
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
          
          // If we have cached articles AND we're not forcing a refresh, return them immediately
          // If force refresh, skip cache and fetch fresh
          if (cachedArticles.length > 0 && !forceRefresh) {
            // If should fetch fresh, do it in background (don't await)
            if (shouldFetch && gnewsApiKey) {
              // Fire and forget - fetch fresh articles in background
              // This will update the cache for next time
              fetchFreshArticlesInBackground(
                supabase,
                supabaseWrite,
                gnewsApiKey,
                REFRESH_INTERVAL_MS
              ).catch(() => {});
            }
            
            return NextResponse.json({
              success: true,
              data: {
                articles: cachedArticles,
                status: 'ok',
                totalResults: cachedArticles.length,
                source: 'Cached Articles',
                cached: true
              },
              lastFetchTime: lastFetchTime,
              nextFetchTime: globalNextFetchTime,
              isCached: true
            });
          }
          // If force refresh, continue to fetch fresh articles below
        }
      } catch (error) {
        // If cache retrieval fails, proceed with fetch
      }
    }
    
    // If no cached articles, fetch fresh ones
    const articles: any[] = [];
    
    // If we have cached articles but should fetch, we already returned them above
    // This code only runs if there are NO cached articles
    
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
    
    try {
      const headlinesResponse = await fetch(
        buildGnewsTopHeadlinesUrl(gnewsApiKey),
        fetchOptionsGnews
      );
      
      // Check for rate limit first
      if (headlinesResponse.status === 403) {
        const errorText = await headlinesResponse.text();
        if (errorText.includes('request limit') || errorText.includes('rate limit') || errorText.includes('quota')) {
          // Return cached articles if available, otherwise return message card
          if (cachedArticles.length > 0) {
            return NextResponse.json({
              success: true,
              data: {
                articles: cachedArticles,
                status: 'ok',
                totalResults: cachedArticles.length,
                source: 'Cached Articles (Rate Limited)',
                cached: true
              },
              lastFetchTime: lastFetchTime,
              nextFetchTime: new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString(),
              isCached: true,
              rateLimited: true
            });
          }
          
          // Return rate limit message card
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
            lastUpdated: new Date().toISOString(),
            lastFetchTime: new Date().toISOString(),
            nextFetchTime: new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString(),
            totalArticles: messageCard.length,
            isUpdating: false,
            nextUpdate: new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString(),
            sources: ['GNews API (Rate Limited)'],
            isOverdue: false
          });
        }
      }
      
      // Process headlines if successful
      if (headlinesResponse.ok) {
        try {
          const data = await headlinesResponse.json();
          if (data.articles && data.articles.length > 0) {
            articles.push(...data.articles.map(mapGnewsArticle));
          }
        } catch (error) {
          // Silently fail
        }
      } else {
        // If response is not ok and not rate limited, log error but continue
        const errorText = await headlinesResponse.text().catch(() => 'Unknown error');
        console.error('GNews API error:', headlinesResponse.status, errorText);
      }
    } catch (error) {
      // If fetch fails completely, return cached articles if available
      if (cachedArticles.length > 0) {
        return NextResponse.json({
          success: true,
          data: {
            articles: cachedArticles,
            status: 'ok',
            totalResults: cachedArticles.length,
            source: 'Cached Articles (API Error)',
            cached: true
          },
          lastFetchTime: lastFetchTime,
          nextFetchTime: new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString(),
          isCached: true
        });
      }
    }
    
    
    // DISABLED NewsAPI - using only GNews for maximum article fetch
    
    // Remove duplicates based on title
    let uniqueArticles = articles.filter((article, index, self) => 
      index === self.findIndex(a => a.title === article.title)
    );

    // If live fetch returned nothing, fall back to DB cache (avoids empty feed on transient API issues)
    if (uniqueArticles.length === 0 && cachedArticles.length > 0) {
      return NextResponse.json({
        success: true,
        data: {
          articles: cachedArticles,
          status: 'ok',
          totalResults: cachedArticles.length,
          source: 'Cached Articles (live fetch empty)',
          cached: true,
        },
        lastFetchTime: lastFetchTime,
        nextFetchTime: new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString(),
        isCached: true,
        usedStaleCache: true,
      });
    }

    const currentFetchTime = new Date().toISOString();
    if (supabaseWrite && uniqueArticles.length > 0) {
      await upsertArticlesAndUpdateMetadata(
        supabaseWrite,
        uniqueArticles,
        windowStartTime,
        callCount,
        REFRESH_INTERVAL_MS
      );
    }

    let responseLastFetch = currentFetchTime;
    let finalNextFetch = new Date(Date.now() + REFRESH_INTERVAL_MS).toISOString();
    if (supabase && uniqueArticles.length > 0) {
      try {
        const { data: metaAfter } = await supabase
          .from('news_cache_metadata')
          .select('next_fetch_time, last_fetch_time')
          .eq('id', 'global')
          .single();
        if (metaAfter?.next_fetch_time) {
          finalNextFetch = metaAfter.next_fetch_time;
        }
        if (metaAfter?.last_fetch_time) {
          responseLastFetch = metaAfter.last_fetch_time;
        }
      } catch {
        // ignore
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
      lastUpdated: responseLastFetch,
      lastFetchTime: responseLastFetch,
      nextFetchTime: finalNextFetch,
      totalArticles: uniqueArticles.length,
      isUpdating: false,
      nextUpdate: finalNextFetch,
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
          .select('*')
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

