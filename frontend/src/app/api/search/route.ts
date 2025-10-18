import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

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

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || query.trim().length === 0) {
      return NextResponse.json({
        success: true,
        results: []
      });
    }

    const gnewsApiKey = process.env.GNEWS_API_KEY;
    
    if (!gnewsApiKey) {
      console.error('GNews API key not configured');
      return NextResponse.json({ 
        error: 'Search service not configured' 
      }, { status: 500 });
    }

    if (!supabase) {
      console.error('Supabase not configured');
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // First, search through cached articles in database
    
    // Sanitize the query for database search
    const sanitizedQuery = query.trim().replace(/[%_\\]/g, '\\$&');
    
    const { data: cachedResults, error: cacheError } = await supabase
      .from('articles')
      .select('*')
      .not('title', 'like', '%_CACHE')
      .or(`title.ilike.%${sanitizedQuery}%,content.ilike.%${sanitizedQuery}%,description.ilike.%${sanitizedQuery}%`)
      .limit(10);

    if (!cacheError && cachedResults && cachedResults.length > 0) {
      
      const processedCachedResults = cachedResults.map((article: any) => {
        const articleId = generateArticleId(article.title, article.url);
        const sanitizedId = sanitizeArticleHash(articleId);
        
        return {
          id: sanitizedId,
          title: article.title || 'No title',
          description: article.description || article.content || 'No description available',
          source: {
            name: article.source || 'Unknown Source'
          },
          url: article.url || '#',
          publishedAt: article.published_at || new Date().toISOString(),
          category: article.category || 'politics',
          imageUrl: article.image_url || null,
          upvotes: article.upvotes || 0,
          downvotes: article.downvotes || 0,
          totalVotes: (article.upvotes || 0) + (article.downvotes || 0),
          comments: article.comments || 0,
          userVote: null,
          lastUpdated: new Date().toISOString(),
          votePercentage: article.upvotes && article.downvotes ? 
            Math.round((article.upvotes / (article.upvotes + article.downvotes)) * 100) : 0
        };
      });

      return NextResponse.json({
        success: true,
        results: processedCachedResults,
        source: 'Cached Articles',
        cached: true
      });
    }

    // If no cached results, search GNews API
    
    // Validate and sanitize the query for GNews API
    const cleanQuery = query.trim().replace(/[^\w\s-]/g, '').substring(0, 100);
    
    if (cleanQuery.length < 2) {
      return NextResponse.json({
        success: true,
        results: [],
        source: 'GNews API',
        cached: false,
        message: 'Query too short'
      });
    }
    
    const gnewsUrl = `https://gnews.io/api/v4/search?q=${encodeURIComponent(cleanQuery)}&lang=en&country=us&max=10&apikey=${gnewsApiKey}`;
    
    const response = await fetch(gnewsUrl, {
      headers: {
        'User-Agent': 'Politix/1.0',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`GNews API search error: ${response.status} ${response.statusText}`, errorText);
      
      // Return empty results instead of error for client-side handling
      return NextResponse.json({
        success: true,
        results: [],
        source: 'GNews API',
        cached: false,
        error: `Search API temporarily unavailable: ${response.status}`
      });
    }

    const data = await response.json();

    if (!data.articles || data.articles.length === 0) {
      return NextResponse.json({
        success: true,
        results: [],
        source: 'GNews API',
        cached: false
      });
    }

    // Process search results
    const processedResults = data.articles.map((article: any, index: number) => {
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

    // Store search results in database for future caching
    for (const article of processedResults) {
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
        console.error(`Error storing search result ${article.id}:`, error);
      }
    }

    return NextResponse.json({
      success: true,
      results: processedResults,
      source: 'GNews API',
      cached: false
    });

  } catch (error) {
    console.error('Error searching articles:', error);
    
    return NextResponse.json({ 
      error: 'Failed to search articles' 
    }, { status: 500 });
  }
}