import { NextResponse } from 'next/server';
import { articleStorage } from '@/lib/article-storage';

export async function GET() {
  try {
    const newsApiKey = process.env.NEWS_API_KEY;
    
    if (!newsApiKey) {
      console.warn('NEWS_API_KEY not configured');
      return NextResponse.json({
        status: 'error',
        totalResults: 0,
        articles: [],
        error: 'News API key not configured'
      });
    }

    // Fetch real news from NewsAPI.org
    const params = new URLSearchParams({
      q: 'president OR politics OR government OR congress OR senate OR election OR policy',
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
      console.error(`NewsAPI error: ${response.status} ${response.statusText}`);
      return NextResponse.json({
        status: 'error',
        totalResults: 0,
        articles: [],
        error: `NewsAPI error: ${response.status} ${response.statusText}`
      });
    }

    const newsData = await response.json();

    // Transform the data to match our frontend format
    const transformedArticles = newsData.articles
      .filter((article: any) => article.title && article.url && article.publishedAt)
      .map((article: any, index: number) => {
        // Create a consistent ID based on article content (same as posts API)
        const articleHash = Buffer.from(article.title + article.url).toString('base64').substring(0, 16).replace(/[^a-zA-Z0-9]/g, '');
        const articleId = `news-${articleHash}-${index}`;
        const transformedArticle = {
          id: articleId,
          title: article.title,
          description: article.description || 'No description available',
          source: { name: article.source.name },
          url: article.url,
          publishedAt: article.publishedAt,
          category: 'politics',
          imageUrl: article.urlToImage,
          // Store additional data for posts API
          content: article.description || article.title,
          newsSource: article.source.name,
          newsUrl: article.url,
          createdAt: article.publishedAt
        };
        
        // Store in articles cache for posts API
        articleStorage.set(articleId, transformedArticle);
        console.log(`Cached article ${articleId}:`, transformedArticle.title);
        
        return transformedArticle;
      });

    return NextResponse.json({
      status: 'ok',
      totalResults: transformedArticles.length,
      articles: transformedArticles,
      source: 'NewsAPI.org'
    });

  } catch (error) {
    console.error('Error fetching news:', error);
    
    // Return error if real API fails
    return NextResponse.json({
      status: 'error',
      totalResults: 0,
      articles: [],
      error: `Failed to fetch news: ${error instanceof Error ? error.message : 'Unknown error'}`
    });
  }
}