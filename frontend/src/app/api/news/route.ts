import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';
import { buildGnewsTopHeadlinesUrl } from '@/lib/gnews-config';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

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
    
    if (!gnewsApiKey) {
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
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // TEMPORARILY DISABLED CACHING - Always fetch fresh articles
    // Skip cache check and always fetch from API

    // Fetch new articles from GNews API (TEMPORARILY INCREASED TO GET MORE ARTICLES)
    const gnewsUrl = buildGnewsTopHeadlinesUrl(gnewsApiKey);
    
    const response = await fetch(gnewsUrl, {
      headers: {
        'User-Agent': 'Politix/1.0',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      
      // TEMPORARILY DISABLED CACHING - Return error directly
      return NextResponse.json({ 
        error: `GNews API error: ${response.status} ${response.statusText}`,
        details: errorText
      }, { status: response.status });
    }

    const data = await response.json();

    if (!data.articles || data.articles.length === 0) {
      // TEMPORARILY DISABLED CACHING - Return empty result directly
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
    for (const article of processedArticles) {
      try {
        // Store in regular articles table for caching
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

        // ALSO store in permanent archive for historical search
        try {
          const { error: archiveError } = await supabase.rpc('archive_article_with_keywords', {
            p_article_id: article.id,
            p_title: article.title,
            p_description: article.description,
            p_content: article.description,
            p_url: article.url,
            p_source_name: article.source.name,
            p_source_url: article.url,
            p_published_at: article.publishedAt,
            p_image_url: article.imageUrl,
            p_category: article.category,
            p_tags: null
          });

          if (archiveError) {
          } else {
          }
        } catch (archiveError) {
        }
      } catch (error) {
      }
    }

    // Cache the processed articles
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

    return NextResponse.json({
      status: 'ok',
      totalResults: processedArticles.length,
      articles: processedArticles,
      source: 'GNews API',
      cached: false
    });

  } catch (error) {
    
    // TEMPORARILY DISABLED CACHING - Return error directly
    return NextResponse.json({ 
      error: 'Failed to fetch news articles' 
    }, { status: 500 });
  }
}