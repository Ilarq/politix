import { NextRequest, NextResponse } from 'next/server';
import { articleStorage } from '@/lib/article-storage';
import fs from 'fs';
import path from 'path';

// In-memory storage for posts/articles
let posts: Record<string, any> = {};

// File-based cache for articles
const CACHE_FILE = '/tmp/articles-cache.json';

function loadArticleCache() {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const data = fs.readFileSync(CACHE_FILE, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Error loading article cache:', error);
  }
  return {};
}

function saveArticleCache(cache: Record<string, any>) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
  } catch (error) {
    console.error('Error saving article cache:', error);
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { postId } = params;
    
    // Check if post exists in our storage
    if (posts[postId]) {
      return NextResponse.json(posts[postId]);
    }
    
    // Check if it's a news article that was cached
    if (postId.startsWith('news-')) {
      // First check in-memory cache
      const cachedArticle = articleStorage.get(postId);
      console.log(`Looking for cached article ${postId}:`, cachedArticle ? 'FOUND' : 'NOT FOUND');
      if (cachedArticle) {
        console.log(`Returning cached article:`, cachedArticle.title);
        return NextResponse.json(cachedArticle);
      }
      
      // Check file-based cache
      const fileCache = loadArticleCache();
      if (fileCache[postId]) {
        console.log(`Found article ${postId} in file cache:`, fileCache[postId].title);
        return NextResponse.json(fileCache[postId]);
      }
      
      console.log(`Article ${postId} not in any cache, fetching from News API...`);
    }
    
    // If it's a news article ID, try to fetch from news API
    if (postId.startsWith('news-')) {
      try {
        const newsApiKey = process.env.NEWS_API_KEY;
        
        if (newsApiKey) {
          // Extract the hash from the postId to help find the article
          const hashPart = postId.replace('news-', '').split('-')[0];
          console.log(`Looking for article with hash: ${hashPart}`);
          
          // Try multiple search queries to find the article
          const searchQueries = [
            'politics OR government OR election OR policy OR congress OR senate OR president',
            'trump OR biden OR election OR politics',
            'news OR politics OR government'
          ];
          
          for (const query of searchQueries) {
            const params = new URLSearchParams({
              q: query,
              language: 'en',
              sortBy: 'publishedAt',
              pageSize: '100', // Increased to get more articles
            });
            
            const response = await fetch(`https://newsapi.org/v2/everything?${params.toString()}`, {
              method: 'GET',
              headers: {
                'X-API-Key': newsApiKey,
              },
            });

            if (response.ok) {
              const newsData = await response.json();
              const articles = newsData.articles
                .filter((article: any) => article.title && article.url && article.publishedAt)
                .map((article: any, index: number) => {
                  // Create a consistent ID based on article content
                  const articleHash = Buffer.from(article.title + article.url).toString('base64').substring(0, 16).replace(/[^a-zA-Z0-9]/g, '');
                  return {
                    id: `news-${articleHash}-${index}`,
                    title: article.title,
                    content: article.description || 'No description available',
                    newsSource: article.source.name,
                    newsUrl: article.url,
                    createdAt: article.publishedAt,
                    imageUrl: article.urlToImage,
                    category: 'politics',
                    hash: articleHash // Store the hash for matching
                  };
                });

              // First try exact ID match
              let article = articles.find((a: any) => a.id === postId);
              
              // If not found, try to find by hash
              if (!article) {
                article = articles.find((a: any) => a.hash === hashPart);
                if (article) {
                  // Update the ID to match the requested postId
                  article.id = postId;
                }
              }
              
              if (article) {
                console.log(`Found article ${postId}:`, article.title);
                // Store it for future requests
                posts[postId] = article;
                
                // Save to file cache
                const fileCache = loadArticleCache();
                fileCache[postId] = article;
                saveArticleCache(fileCache);
                
                return NextResponse.json(article);
              }
            }
          }
          
          console.log(`Article ${postId} not found in any News API results`);
        }
      } catch (error) {
        console.error('Error fetching from news API:', error);
      }
    }
    
    // Return a default post if not found
    const defaultPost = {
      id: postId,
      title: 'Article Not Found',
      content: 'This article could not be loaded.',
      newsSource: 'Unknown',
      newsUrl: '#',
      createdAt: new Date().toISOString(),
      imageUrl: null,
      category: 'politics'
    };
    
    return NextResponse.json(defaultPost);
  } catch (error) {
    console.error('Error fetching post:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { postId } = params;
    const body = await request.json();
    
    // Create or update post
    const post = {
      id: postId,
      title: body.title || 'Untitled',
      content: body.content || '',
      newsSource: body.newsSource || 'Unknown',
      newsUrl: body.newsUrl || '#',
      createdAt: body.createdAt || new Date().toISOString(),
      imageUrl: body.imageUrl || null,
      category: body.category || 'politics',
      ...body
    };
    
    posts[postId] = post;
    
    return NextResponse.json({ 
      success: true, 
      post 
    });
  } catch (error) {
    console.error('Error creating/updating post:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
