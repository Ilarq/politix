import { NextRequest, NextResponse } from 'next/server';
import { articleStorage } from '@/lib/article-storage';

// Force dynamic rendering
export const dynamic = 'force-dynamic';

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

    // Get all cached articles
    const allArticles = articleStorage.getAll();
    const articlesArray = Object.values(allArticles);

    // Search through cached articles first
    const cachedSearchResults = articlesArray
      .filter((article: any) => {
        const searchTerm = query.toLowerCase();
        return (
          article.title?.toLowerCase().includes(searchTerm) ||
          article.content?.toLowerCase().includes(searchTerm) ||
          article.description?.toLowerCase().includes(searchTerm)
        );
      })
      .map((article: any) => ({
        id: article.id,
        title: article.title,
        content: article.content || article.description || 'No description available',
        source: article.source?.name || article.newsSource || 'Unknown',
        url: article.url || article.newsUrl || '#',
        publishedAt: article.publishedAt || article.createdAt || new Date().toISOString(),
        commentCount: 0, // We could fetch this from comments API if needed
        upvotes: 0, // We could fetch this from votes API if needed
        downvotes: 0
      }));

    // If we found cached results, return them
    if (cachedSearchResults.length > 0) {
      return NextResponse.json({
        success: true,
        results: cachedSearchResults.slice(0, 20)
      });
    }

    // If no cached results, try to fetch from news API
    try {
      const newsApiKey = process.env.NEWS_API_KEY;
      if (newsApiKey) {
        const params = new URLSearchParams({
          q: query,
          language: 'en',
          sortBy: 'publishedAt',
          pageSize: '20',
        });

        const response = await fetch(`https://newsapi.org/v2/everything?${params.toString()}`, {
          method: 'GET',
          headers: {
            'X-API-Key': newsApiKey,
          },
        });

        if (response.ok) {
          const newsData = await response.json();
          const searchResults = newsData.articles
            .filter((article: any) => article.title && article.url && article.publishedAt)
            .map((article: any, index: number) => {
              // Create a consistent ID based on article content
              const articleHash = Buffer.from(article.title + article.url).toString('base64').substring(0, 16).replace(/[^a-zA-Z0-9]/g, '');
              const articleId = `news-${articleHash}-${index}`;
              
              // Create the article object for caching
              const articleData = {
                id: articleId,
                title: article.title,
                content: article.description || 'No description available',
                source: { name: article.source.name },
                url: article.url,
                publishedAt: article.publishedAt,
                imageUrl: article.urlToImage,
                category: 'politics',
                // Store additional data for posts API
                newsSource: article.source.name,
                newsUrl: article.url,
                createdAt: article.publishedAt,
                hash: articleHash
              };
              
              // Store in articles cache for posts API
              articleStorage.set(articleId, articleData);
              
              return {
                id: articleId,
                title: article.title,
                content: article.description || 'No description available',
                source: article.source.name,
                url: article.url,
                publishedAt: article.publishedAt,
                commentCount: 0, // Default to 0 for new articles
                upvotes: 0,
                downvotes: 0
              };
            });

          return NextResponse.json({
            success: true,
            results: searchResults
          });
        }
      }
    } catch (error) {
      console.error('Error fetching from News API:', error);
    }

    // If no results found anywhere, return empty
    const searchResults: any[] = [];

    return NextResponse.json({
      success: true,
      results: searchResults
    });

  } catch (error) {
    console.error('Error in search API:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to search articles'
    }, { status: 500 });
  }
}
