import { NextRequest, NextResponse } from 'next/server';
import { enforceRateLimit } from '@/lib/api-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const rl = enforceRateLimit(request, {
      routeId: 'search',
      max: 45,
      windowMs: 60_000,
    });
    if (rl) return rl;

    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';


    // Fetch directly from GNews API using the search term
    const gnewsApiKey = process.env.GNEWS_API_KEY;
    if (!gnewsApiKey) {
      return NextResponse.json({ 
        success: false,
        error: 'GNews API key not configured',
        results: []
      }, { status: 500 });
    }

    // Search GNews API with the user's query - get up to 50 articles
    const searchUrl = `https://gnews.io/api/v4/search?q=${encodeURIComponent(query)}&lang=en&sortby=publishedAt&max=50&apikey=${gnewsApiKey}`;
    
    
    const searchResponse = await fetch(searchUrl, {
      headers: { 'User-Agent': 'Politix/1.0' },
      cache: 'no-store'
    });


    if (!searchResponse.ok) {
      const errorText = await searchResponse.text();
      
      // Check if we hit rate limit (403 with "request limit" in error text)
      if (searchResponse.status === 403 && (errorText.includes('request limit') || errorText.includes('rate limit') || errorText.includes('quota'))) {
        return NextResponse.json({ 
          success: true,
          rateLimited: true,
          message: 'Articles are being fetched, check back later',
          results: [],
          query: query
        }, { status: 200 });
      }
      
      return NextResponse.json(
        {
          success: false,
          error: `GNews search failed: ${searchResponse.status}`,
          results: [],
          ...(process.env.NODE_ENV === 'development'
            ? { details: errorText.substring(0, 200) }
            : {}),
        },
        { status: 500 }
      );
    }

    const searchData = await searchResponse.json();
    
    // Check if the response indicates rate limiting
    if (searchData.errors && (searchData.errors.includes('rate limit') || searchData.errors.includes('quota') || searchData.errors.includes('request limit'))) {
      return NextResponse.json({
        success: true,
        rateLimited: true,
        message: 'Articles are being fetched, check back later',
        results: [],
        query: query
      }, { status: 200 });
    }
    
    const articles = (searchData.articles || []).map((article: any) => ({
      ...article,
      source: typeof article.source === 'string' ? article.source : article.source?.name || 'GNews',
      category: 'politics'
    }));


    return NextResponse.json({
      success: true,
      results: articles,
      totalArticles: articles.length,
      matchedArticles: articles.length,
      query: query
    });

  } catch (error: any) {
    return NextResponse.json({ 
      success: false,
      error: `Search failed: ${error.message || 'Unknown error'}`,
      results: [],
      details: error.stack
    }, { status: 500 });
  }
}
