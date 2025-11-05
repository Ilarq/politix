import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

// Generate consistent article ID (same as search API)
function generateArticleId(title: string, url: string): string {
  const combined = `${title}-${url}`;
  const hash = crypto.createHash('md5').update(combined).digest('hex');
  return `news-${hash.substring(0, 16).toUpperCase()}`;
}

// Convert article ID to UUID format (same as used in comments API)
function articleIdToUUID(articleId: string): string {
  const hash = crypto.createHash('md5').update(articleId).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
}

// Sanitize article hash for database storage (same as search API)
function sanitizeArticleHash(hash: string): string {
  return hash.replace(/[^a-zA-Z0-9]/g, '');
}

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { postId } = params;

    if (!postId) {
      return NextResponse.json({ 
        error: 'Post ID is required' 
      }, { status: 400 });
    }


    // PRIORITY 1: Try to fetch from news cache FIRST to get the real URL
    // This ensures we always get the actual article URL if it exists
    try {
      const url = new URL(request.url);
      const searchParams = url.searchParams;
      const title = searchParams.get('title');
      
      const newsCacheResponse = await fetch(`${request.nextUrl.origin}/api/news-cache/cached`, {
        cache: 'no-store'
      });
      if (newsCacheResponse.ok) {
        const newsCacheData = await newsCacheResponse.json();
        const articles = newsCacheData.data?.articles || newsCacheData.articles || [];
        
        
        let foundArticle: any = null;
        
        // Strategy 1: Direct ID match
        foundArticle = articles.find((a: any) => a.id === postId);
        if (foundArticle) {
        }
        
        // Strategy 2: URL match if postId is a URL
        if (!foundArticle && postId.startsWith('http')) {
          foundArticle = articles.find((a: any) => a.url === postId);
          if (foundArticle) {
          }
        }
        
        // Strategy 3: Hash matching - Generate hash from each article's title-URL and compare
        if (!foundArticle) {
          const hashPattern = /^[a-f0-9]{32}$/i;
          if (hashPattern.test(postId)) {
            for (const a of articles) {
              if (!a.url || !a.title) continue;
              
              // Try title-URL combination hash (most common)
              const combinedHash = crypto.createHash('md5').update(`${a.title}-${a.url}`).digest('hex');
              if (combinedHash === postId.toLowerCase()) {
                foundArticle = a;
                break;
              }
              
              // Try URL-only hash
              const urlHash = crypto.createHash('md5').update(a.url).digest('hex');
              if (urlHash === postId.toLowerCase()) {
                foundArticle = a;
                break;
              }
              
              // Try title-only hash
              const titleHash = crypto.createHash('md5').update(a.title).digest('hex');
              if (titleHash === postId.toLowerCase()) {
                foundArticle = a;
                break;
              }
            }
          }
        }
        
        // Strategy 4: Title matching (most lenient) - try this LAST as it's least reliable
        if (!foundArticle && title) {
          const normalizedTitle = title.toLowerCase().trim().replace(/[^\w\s]/g, '');
          
          // Try exact match first
          foundArticle = articles.find((a: any) => {
            if (!a.title) return false;
            const articleTitle = a.title.toLowerCase().trim().replace(/[^\w\s]/g, '');
            return articleTitle === normalizedTitle;
          });
          
          if (foundArticle) {
          }
          
          // Try contains match
          if (!foundArticle) {
            foundArticle = articles.find((a: any) => {
              if (!a.title) return false;
              const articleTitle = a.title.toLowerCase().trim().replace(/[^\w\s]/g, '');
              // Check if either contains the other (for slight variations)
              return articleTitle.includes(normalizedTitle) || normalizedTitle.includes(articleTitle) ||
                     // Check if they share significant words (at least 3 words in common)
                     (() => {
                       const titleWords = normalizedTitle.split(/\s+/).filter((w: string) => w.length > 3);
                       const articleWords = articleTitle.split(/\s+/).filter((w: string) => w.length > 3);
                       const commonWords = titleWords.filter((w: string) => articleWords.includes(w));
                       return commonWords.length >= 3;
                     })();
            });
            
            if (foundArticle) {
            }
          }
        }
        
        if (foundArticle) {
          if (foundArticle.url && foundArticle.url.startsWith('http')) {
            
            // Get vote counts
            const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
            let voteCounts = { upvotes: 0, downvotes: 0 };
            if (voteResponse.ok) {
              const voteData = await voteResponse.json();
              voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
            }
            
            // Return the article with REAL URL immediately
            const articleFromCache = {
              id: foundArticle.id || postId,
              title: foundArticle.title,
              description: foundArticle.description || foundArticle.content || '',
              source: {
                name: foundArticle.source?.name || foundArticle.source || 'Unknown'
              },
              url: foundArticle.url,
              publishedAt: foundArticle.publishedAt || foundArticle.published_at || new Date().toISOString(),
              category: foundArticle.category || 'politics',
              imageUrl: foundArticle.imageUrl || foundArticle.image_url || null,
              upvotes: voteCounts.upvotes,
              downvotes: voteCounts.downvotes,
              totalVotes: voteCounts.upvotes + voteCounts.downvotes,
              comments: 0,
              userVote: null,
              lastUpdated: new Date().toISOString(),
              votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
                Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
              content: foundArticle.description || foundArticle.content || '',
              newsSource: foundArticle.source?.name || foundArticle.source || 'Unknown',
              newsUrl: foundArticle.url,
              createdAt: foundArticle.publishedAt || foundArticle.published_at || new Date().toISOString()
            };
            
            return NextResponse.json(articleFromCache);
          } else {
          }
        } else {
          if (title) {
            // Log first few article titles for debugging
          }
        }
      }
    } catch (cacheError) {
    }

    // PRIORITY 2: Try to fetch from Supabase database
    if (supabase && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      
      // Check if postId is a valid UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const isValidUUID = uuidRegex.test(postId);
      
      
      let article = null;
      let articleError = null;
      
      // Try to query Supabase first
      const result = await supabase
        .from('articles')
        .select('*')
        .eq('id', postId)
        .not('title', 'like', '%_CACHE')
        .single();
      
      article = result.data;
      articleError = result.error;
      
      // If not found by ID and postId is a hash, try to find by title (from query params)
      if (articleError && !article) {
        const url = new URL(request.url);
        const searchParams = url.searchParams;
        const title = searchParams.get('title');
        
        if (title) {
          const titleResult = await supabase
            .from('articles')
            .select('*')
            .ilike('title', `%${title.substring(0, 50)}%`) // Use first 50 chars to avoid query issues
            .not('title', 'like', '%_CACHE')
            .limit(5);
          
          if (titleResult.data && titleResult.data.length > 0) {
            // Find the closest match
            const normalizedTitle = title.toLowerCase().trim();
            const bestMatch = titleResult.data.find((a: any) => {
              const articleTitle = (a.title || '').toLowerCase().trim();
              return articleTitle === normalizedTitle || articleTitle.includes(normalizedTitle) || normalizedTitle.includes(articleTitle);
            });
            
            article = bestMatch || titleResult.data[0];
            articleError = null;
          }
        }
      }

      if (!articleError && article) {
        
        // Transform article data to match frontend format
        const transformedArticle = {
          id: article.id,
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
            Math.round((article.upvotes / (article.upvotes + article.downvotes)) * 100) : 0,
          // Additional fields for compatibility
          content: article.content || article.description || article.title,
          newsSource: article.source || 'Unknown Source',
          newsUrl: article.url || '#',
          createdAt: article.published_at || new Date().toISOString()
        };

        return NextResponse.json(transformedArticle);
      }
    }

    // If not found in Supabase, try to fetch from the news cache API (current articles)
    try {
      const newsCacheResponse = await fetch(`${request.nextUrl.origin}/api/news-cache/cached`, {
        cache: 'no-store'
      });
      if (newsCacheResponse.ok) {
        const newsCacheData = await newsCacheResponse.json();
        const articles = newsCacheData.data?.articles || newsCacheData.articles || [];
        
        // Try multiple matching strategies since article IDs can be in different formats
        // 1. Direct ID match
        let article = articles.find((a: any) => a.id === postId);
        
        // 2. If no direct match, try matching by URL (some articles use URL as ID)
        if (!article) {
          // Try to extract URL from postId if it's a URL
          if (postId.startsWith('http')) {
            article = articles.find((a: any) => a.url === postId);
          }
        }
        
        // 3. Try matching by generating hash from article URL/title (if postId is a hash)
        if (!article) {
          const hashPattern = /^[a-f0-9]{32}$/i;
          if (hashPattern.test(postId)) {
            // Try to generate hash from each article's URL or title and see if it matches
            article = articles.find((a: any) => {
              if (!a.url && !a.title) return false;
              
              // Try generating hash from URL (most likely source)
              if (a.url) {
                const urlHash = crypto.createHash('md5').update(a.url).digest('hex');
                if (urlHash === postId.toLowerCase()) return true;
              }
              
              // Try generating hash from title
              if (a.title) {
                const titleHash = crypto.createHash('md5').update(a.title).digest('hex');
                if (titleHash === postId.toLowerCase()) return true;
              }
              
              // Try generating hash from title + URL combination (most common format)
              if (a.title && a.url) {
                const combinedHash = crypto.createHash('md5').update(`${a.title}-${a.url}`).digest('hex');
                if (combinedHash === postId.toLowerCase()) return true;
              }
              
              // Also check if article ID contains the hash or matches when normalized
              if (a.id) {
                if (a.id.includes(postId)) return true;
                const normalizedId = a.id.toLowerCase().replace(/[^a-f0-9]/g, '');
                if (normalizedId === postId.toLowerCase()) return true;
              }
              
              return false;
            });
          }
        }
        
        // 4. If still not found, try searching by title from query params (if available)
        if (!article) {
          const url = new URL(request.url);
          const searchParams = url.searchParams;
          const title = searchParams.get('title');
          
          if (title) {
            // Try fuzzy title matching
            const normalizedTitle = title.toLowerCase().trim();
            
            article = articles.find((a: any) => {
              if (!a.title) return false;
              const articleTitle = a.title.toLowerCase().trim();
              
              // Exact match
              if (articleTitle === normalizedTitle) {
                return true;
              }
              
              // Contains match (for partial titles)
              if (articleTitle.includes(normalizedTitle) || normalizedTitle.includes(articleTitle)) {
                return true;
              }
              
              // Check if key words match (at least 3 words in common)
              const titleWords = normalizedTitle.split(/\s+/).filter((w: string) => w.length > 3);
              const articleWords = articleTitle.split(/\s+/).filter((w: string) => w.length > 3);
              const commonWords = titleWords.filter((w: string) => articleWords.includes(w));
              if (commonWords.length >= 3) {
                return true;
              }
              return false;
            });
            
            if (!article) {
              // Log first few article titles for debugging
              const sampleTitles = articles.slice(0, 5).map((a: any) => a.title).filter(Boolean);
            }
          }
        }
        
        if (article && !article.isMessageCard) {
          // Get vote counts from the vote storage
          const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
          let voteCounts = { upvotes: 0, downvotes: 0 };
          if (voteResponse.ok) {
            const voteData = await voteResponse.json();
            voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
          }
          
          // Transform article data to match frontend format
          const transformedArticle = {
            id: article.id,
            title: article.title || 'No title',
            description: article.description || article.content || 'No description available',
            source: {
              name: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown Source'
            },
            url: article.url || '#',
            publishedAt: article.publishedAt || new Date().toISOString(),
            category: article.category || 'politics',
            imageUrl: article.imageUrl || article.image_url || null,
            upvotes: voteCounts.upvotes,
            downvotes: voteCounts.downvotes,
            totalVotes: voteCounts.upvotes + voteCounts.downvotes,
            comments: article.comments || 0,
            userVote: null,
            lastUpdated: new Date().toISOString(),
            votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
              Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
            // Additional fields for compatibility
            content: article.content || article.description || article.title,
            newsSource: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown Source',
            newsUrl: article.url || '#',
            createdAt: article.publishedAt || new Date().toISOString()
          };

          return NextResponse.json(transformedArticle);
        }
      }
    } catch (newsCacheError) {
    }
    
    // Also try the regular news API as fallback
    try {
      const newsResponse = await fetch(`${request.nextUrl.origin}/api/news`);
      if (newsResponse.ok) {
        const newsData = await newsResponse.json();
        const article = newsData.articles?.find((a: any) => a.id === postId);
        
        if (article) {
          
          // Get vote counts from the vote storage
          const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
          let voteCounts = { upvotes: 0, downvotes: 0 };
          if (voteResponse.ok) {
            const voteData = await voteResponse.json();
            voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
          }
          
          // Transform article data to match frontend format
          const transformedArticle = {
            id: article.id,
            title: article.title || 'No title',
            description: article.description || article.content || 'No description available',
            source: {
              name: article.source?.name || article.source || 'Unknown Source'
            },
            url: article.url || '#',
            publishedAt: article.publishedAt || new Date().toISOString(),
            category: article.category || 'politics',
            imageUrl: article.imageUrl || article.image_url || null,
            upvotes: voteCounts.upvotes,
            downvotes: voteCounts.downvotes,
            totalVotes: voteCounts.upvotes + voteCounts.downvotes,
            comments: article.comments || 0,
            userVote: null,
            lastUpdated: new Date().toISOString(),
            votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
              Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
            // Additional fields for compatibility
            content: article.content || article.description || article.title,
            newsSource: article.source?.name || article.source || 'Unknown Source',
            newsUrl: article.url || '#',
            createdAt: article.publishedAt || new Date().toISOString()
          };

          return NextResponse.json(transformedArticle);
        }
      }
    } catch (newsError) {
    }

    // If not found in news API, try to get the article from search API
    
    try {
      // Try to get the article from search API using the article ID
      // First try searching for the ID directly
      const searchResponse = await fetch(`${request.nextUrl.origin}/api/search?q=${encodeURIComponent(postId)}`);
      if (searchResponse.ok) {
        const searchData = await searchResponse.json();
        const article = searchData.results?.find((a: any) => a.id === postId);
        
        if (article) {
          
          // Get vote counts from the vote storage
          const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
          let voteCounts = { upvotes: 0, downvotes: 0 };
          if (voteResponse.ok) {
            const voteData = await voteResponse.json();
            voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
          }
          
          // Return the full article with vote data
          const fullArticle = {
            id: article.id,
            title: article.title,
            description: article.description,
            source: article.source,
            url: article.url,
            publishedAt: article.publishedAt,
            category: article.category,
            imageUrl: article.imageUrl,
            upvotes: voteCounts.upvotes,
            downvotes: voteCounts.downvotes,
            totalVotes: voteCounts.upvotes + voteCounts.downvotes,
            comments: article.comments || 0,
            userVote: null,
            lastUpdated: new Date().toISOString(),
            votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
              Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
            // Additional fields for compatibility
            content: article.description,
            newsSource: article.source?.name || article.source,
            newsUrl: article.url,
            createdAt: article.publishedAt,
            isFromSearch: true
          };

          return NextResponse.json(fullArticle);
        }
      }
      
      // If not found by ID search, try searching for common terms that might match
      // This is a fallback for articles that might be found by title keywords
      
      // Extract potential keywords from the article ID (this is a heuristic approach)
      // For news articles, we can try searching for common political terms
      const commonTerms = ['trump', 'biden', 'charlie', 'kirk', 'election', 'politics', 'news'];
      for (const term of commonTerms) {
        const keywordSearchResponse = await fetch(`${request.nextUrl.origin}/api/search?q=${encodeURIComponent(term)}`);
        if (keywordSearchResponse.ok) {
          const keywordSearchData = await keywordSearchResponse.json();
          const article = keywordSearchData.results?.find((a: any) => a.id === postId);
          
          if (article) {
            
            // Get vote counts from the vote storage
            const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
            let voteCounts = { upvotes: 0, downvotes: 0 };
            if (voteResponse.ok) {
              const voteData = await voteResponse.json();
              voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
            }
            
            // Return the full article with vote data
            const fullArticle = {
              id: article.id,
              title: article.title,
              description: article.description,
              source: article.source,
              url: article.url,
              publishedAt: article.publishedAt,
              category: article.category,
              imageUrl: article.imageUrl,
              upvotes: voteCounts.upvotes,
              downvotes: voteCounts.downvotes,
              totalVotes: voteCounts.upvotes + voteCounts.downvotes,
              comments: article.comments || 0,
              userVote: null,
              lastUpdated: new Date().toISOString(),
              votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
                Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
              // Additional fields for compatibility
              content: article.description,
              newsSource: article.source?.name || article.source,
              newsUrl: article.url,
              createdAt: article.publishedAt,
              isFromSearch: true
            };

            return NextResponse.json(fullArticle);
          }
        }
      }
    } catch (searchError) {
    }

    // If not found in search API, try a more comprehensive search approach
    try {
      // Try searching with broader terms that might match the article ID
      // For news articles with IDs like "newsE8D973A8F91258F4", try searching for "news" or common political terms
      const searchTerms = ['news', 'politics', 'climate', 'agreement', 'paris'];
      
      for (const term of searchTerms) {
        const comprehensiveSearchResponse = await fetch(`${request.nextUrl.origin}/api/search?q=${encodeURIComponent(term)}&limit=20`);
        if (comprehensiveSearchResponse.ok) {
          const comprehensiveSearchData = await comprehensiveSearchResponse.json();
          const article = comprehensiveSearchData.results?.find((a: any) => a.id === postId);
          
          if (article) {
            
            // Get vote counts from the vote storage
            const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
            let voteCounts = { upvotes: 0, downvotes: 0 };
            if (voteResponse.ok) {
              const voteData = await voteResponse.json();
              voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
            }
            
            // Return the full article with vote data
            const fullArticle = {
              id: article.id,
              title: article.title,
              description: article.description,
              source: article.source,
              url: article.url,
              publishedAt: article.publishedAt,
              category: article.category,
              imageUrl: article.imageUrl,
              upvotes: voteCounts.upvotes,
              downvotes: voteCounts.downvotes,
              totalVotes: voteCounts.upvotes + voteCounts.downvotes,
              comments: article.comments || 0,
              userVote: null,
              lastUpdated: new Date().toISOString(),
              votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
                Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
              // Additional fields for compatibility
              content: article.description,
              newsSource: article.source?.name || article.source,
              newsUrl: article.url,
              createdAt: article.publishedAt,
              isFromComprehensiveSearch: true
            };

            return NextResponse.json(fullArticle);
          }
        }
      }
    } catch (comprehensiveSearchError) {
    }

    // If still not found, try to generate the article from known fallback content
    // This handles cases where the article ID matches known fallback articles
    try {
      // Define fallback content (same as search API)
      const fallbackContent = {
        'paris': [
          {
            title: 'Paris Climate Agreement Updates and Global Impact',
            description: 'Recent developments in the Paris Climate Agreement and its effects on global climate policy.',
            source: 'Climate News',
            category: 'environment'
          }
        ],
        'japan': [
          {
            title: 'Japan Economic Recovery and Monetary Policy Updates',
            description: 'Latest developments in Japan\'s economic recovery and Bank of Japan monetary policy decisions.',
            source: 'Economic News',
            category: 'economy'
          },
          {
            title: 'Japan-US Trade Relations and Technology Cooperation',
            description: 'Current state of trade relations between Japan and the United States, focusing on technology partnerships.',
            source: 'Trade News',
            category: 'international'
          }
        ],
        'nvidia': [
          {
            title: 'NVIDIA AI Chip Demand and Market Performance',
            description: 'Analysis of NVIDIA\'s recent market performance and the growing demand for AI chips.',
            source: 'Technology News',
            category: 'technology'
          },
          {
            title: 'NVIDIA Data Center Revenue and Cloud Computing Growth',
            description: 'Latest financial results showing NVIDIA\'s data center revenue growth and cloud computing expansion.',
            source: 'Financial News',
            category: 'business'
          }
        ]
      };

      // Generate all possible fallback articles with correct IDs
      const fallbackArticles: any[] = [];
      for (const [keyword, articles] of Object.entries(fallbackContent)) {
        articles.forEach((article, index) => {
          const articleId = generateArticleId(article.title, `fallback-${keyword}-${index}`);
          const sanitizedId = sanitizeArticleHash(articleId);
          
          fallbackArticles.push({
            id: sanitizedId,
            title: article.title,
            description: article.description,
            source: { name: article.source },
            url: '#',
            publishedAt: new Date().toISOString(),
            category: article.category
          });
        });
      }
      
      const fallbackArticle = fallbackArticles.find(a => a.id === postId);
      if (fallbackArticle) {
        
        // Get vote counts from the vote storage
        const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
        let voteCounts = { upvotes: 0, downvotes: 0 };
        if (voteResponse.ok) {
          const voteData = await voteResponse.json();
          voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
        }
        
        const fullArticle = {
          id: fallbackArticle.id,
          title: fallbackArticle.title,
          description: fallbackArticle.description,
          source: fallbackArticle.source,
          url: fallbackArticle.url,
          publishedAt: fallbackArticle.publishedAt,
          category: fallbackArticle.category,
          imageUrl: null,
          upvotes: voteCounts.upvotes,
          downvotes: voteCounts.downvotes,
          totalVotes: voteCounts.upvotes + voteCounts.downvotes,
          comments: 0,
          userVote: null,
          lastUpdated: new Date().toISOString(),
          votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
            Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
          // Additional fields for compatibility
          content: fallbackArticle.description,
          newsSource: fallbackArticle.source?.name || 'Unknown Source',
          newsUrl: fallbackArticle.url,
          createdAt: fallbackArticle.publishedAt,
          isFromFallback: true
        };

        return NextResponse.json(fullArticle);
      }
    } catch (fallbackError) {
    }

    // If not found in comprehensive search, try to get article details from article_details table
    try {
      if (supabase) {
        const { data: articleDetails, error: detailsError } = await supabase
          .from('article_details')
          .select('*')
          .eq('article_id', postId)
          .single();
        
        if (!detailsError && articleDetails) {
          
          // Get vote counts from the vote storage
          const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
          let voteCounts = { upvotes: 0, downvotes: 0 };
          if (voteResponse.ok) {
            const voteData = await voteResponse.json();
            voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
          }
          
          const articleFromDetails = {
            id: postId,
            title: articleDetails.title || 'No title',
            description: articleDetails.description || 'No description available',
            source: {
              name: articleDetails.source_name || 'Unknown Source'
            },
            url: articleDetails.url || '#',
            publishedAt: articleDetails.published_at || new Date().toISOString(),
            category: articleDetails.category || 'politics',
            imageUrl: articleDetails.image_url || null,
            upvotes: voteCounts.upvotes,
            downvotes: voteCounts.downvotes,
            totalVotes: voteCounts.upvotes + voteCounts.downvotes,
            comments: 0,
            userVote: null,
            lastUpdated: new Date().toISOString(),
            votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
              Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
            // Additional fields for compatibility
            content: articleDetails.description || articleDetails.title,
            newsSource: articleDetails.source_name || 'Unknown Source',
            newsUrl: articleDetails.url || '#',
            createdAt: articleDetails.published_at || new Date().toISOString(),
            isFromDetails: true
          };

          return NextResponse.json(articleFromDetails);
        }
      }
    } catch (detailsError) {
    }

    // Only show "Archived" as a last resort - try one more comprehensive search
    // Check if article exists anywhere by searching all possible tables/sources
    try {
      // Try searching permanent archive if it exists
      if (supabase) {
        // Try article_details table with different ID formats
        const { data: articleDetails2, error: detailsError2 } = await supabase
          .from('article_details')
          .select('*')
          .or(`article_id.eq.${postId},article_uuid.eq.${postId}`)
          .limit(1);
        
        if (!detailsError2 && articleDetails2 && articleDetails2.length > 0) {
          const articleDetail = articleDetails2[0];
          
          // Get vote counts
          const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
          let voteCounts = { upvotes: 0, downvotes: 0 };
          if (voteResponse.ok) {
            const voteData = await voteResponse.json();
            voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
          }
          
          const articleFromDetails = {
            id: postId,
            title: articleDetail.title || 'No title',
            description: articleDetail.description || 'No description available',
            source: {
              name: articleDetail.source_name || 'Unknown Source'
            },
            url: articleDetail.url || '#',
            publishedAt: articleDetail.published_at || new Date().toISOString(),
            category: articleDetail.category || 'politics',
            imageUrl: articleDetail.image_url || null,
            upvotes: voteCounts.upvotes,
            downvotes: voteCounts.downvotes,
            totalVotes: voteCounts.upvotes + voteCounts.downvotes,
            comments: 0,
            userVote: null,
            lastUpdated: new Date().toISOString(),
            votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
              Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
            content: articleDetail.description || articleDetail.title,
            newsSource: articleDetail.source_name || 'Unknown Source',
            newsUrl: articleDetail.url || '#',
            createdAt: articleDetail.published_at || new Date().toISOString()
          };

          return NextResponse.json(articleFromDetails);
        }
      }
    } catch (comprehensiveError) {
    }

    // Before showing archived, try to find the real article URL from news cache by title
    try {
      const url = new URL(request.url);
      const searchParams = url.searchParams;
      const title = searchParams.get('title');
      
      if (title) {
        
        // Try to find the actual article in the news cache by title
        try {
          const newsCacheResponse = await fetch(`${request.nextUrl.origin}/api/news-cache/cached`, {
            cache: 'no-store'
          });
          if (newsCacheResponse.ok) {
            const newsCacheData = await newsCacheResponse.json();
            const articles = newsCacheData.data?.articles || newsCacheData.articles || [];
            
            // Try to find article by title (fuzzy match)
            const normalizedTitle = title.toLowerCase().trim();
            let foundArticle = articles.find((a: any) => {
              if (!a.title) return false;
              const articleTitle = a.title.toLowerCase().trim();
              return articleTitle === normalizedTitle || 
                     articleTitle.includes(normalizedTitle) || 
                     normalizedTitle.includes(articleTitle);
            });
            
            // If still not found, try matching by hash
            if (!foundArticle) {
              const hashPattern = /^[a-f0-9]{32}$/i;
              if (hashPattern.test(postId)) {
                foundArticle = articles.find((a: any) => {
                  if (!a.url && !a.title) return false;
                  if (a.url) {
                    const urlHash = crypto.createHash('md5').update(a.url).digest('hex');
                    if (urlHash === postId.toLowerCase()) return true;
                  }
                  if (a.title && a.url) {
                    const combinedHash = crypto.createHash('md5').update(`${a.title}-${a.url}`).digest('hex');
                    if (combinedHash === postId.toLowerCase()) return true;
                  }
                  return false;
                });
              }
            }
            
            if (foundArticle && foundArticle.url && foundArticle.url.startsWith('http')) {
              
              // Generate a UUID for this article based on postId
              const articleUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId) 
                ? postId 
                : articleIdToUUID(postId);
              
              // Get vote counts
              const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
              let voteCounts = { upvotes: 0, downvotes: 0 };
              if (voteResponse.ok) {
                const voteData = await voteResponse.json();
                voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
              }
              
              // Upsert article with REAL URL
              if (supabase) {
                await supabase
                  .from('articles')
                  .upsert({
                    id: articleUUID,
                    title: foundArticle.title || title,
                    content: foundArticle.description || foundArticle.content || `Discussion about: ${title}`,
                    source: foundArticle.source?.name || foundArticle.source || 'Unknown',
                    url: foundArticle.url,
                    published_at: foundArticle.publishedAt || foundArticle.published_at || new Date().toISOString()
                  }, {
                    onConflict: 'id'
                  });
              }
              
              const articleWithRealUrl = {
                id: articleUUID,
                title: foundArticle.title || title,
                description: foundArticle.description || foundArticle.content || `Discussion about: ${title}`,
                source: {
                  name: foundArticle.source?.name || foundArticle.source || 'Unknown'
                },
                url: foundArticle.url,
                publishedAt: foundArticle.publishedAt || foundArticle.published_at || new Date().toISOString(),
                category: foundArticle.category || 'politics',
                imageUrl: foundArticle.imageUrl || foundArticle.image_url || null,
                upvotes: voteCounts.upvotes,
                downvotes: voteCounts.downvotes,
                totalVotes: voteCounts.upvotes + voteCounts.downvotes,
                comments: 0,
                userVote: null,
                lastUpdated: new Date().toISOString(),
                votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
                  Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
                content: foundArticle.description || foundArticle.content || `Discussion about: ${title}`,
                newsSource: foundArticle.source?.name || foundArticle.source || 'Unknown',
                newsUrl: foundArticle.url,
                createdAt: foundArticle.publishedAt || foundArticle.published_at || new Date().toISOString()
              };

              return NextResponse.json(articleWithRealUrl);
            }
          }
        } catch (cacheError) {
        }
        
        // If no real URL found, create placeholder article
        if (supabase) {
          
          // Generate a UUID for this article based on postId
          const articleUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(postId) 
            ? postId 
            : articleIdToUUID(postId);
          
          // Get vote counts
          const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
          let voteCounts = { upvotes: 0, downvotes: 0 };
          if (voteResponse.ok) {
            const voteData = await voteResponse.json();
            voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
          }
          
          // Upsert article with placeholder URL
          const { data: upsertedArticle, error: upsertError } = await supabase
            .from('articles')
            .upsert({
              id: articleUUID,
              title: title,
              content: `Discussion about: ${title}`,
              source: 'Politix Discussion',
              url: `#${postId}`,
              published_at: new Date().toISOString()
            }, {
              onConflict: 'id'
            })
            .select()
            .single();
          
          if (!upsertError && upsertedArticle) {
            
            const createdArticle = {
              id: upsertedArticle.id,
              title: upsertedArticle.title || title,
              description: upsertedArticle.content || `Discussion about: ${title}`,
              source: {
                name: upsertedArticle.source || 'Politix Discussion'
              },
              url: upsertedArticle.url || `#${postId}`,
              publishedAt: upsertedArticle.published_at || new Date().toISOString(),
              category: 'politics',
              imageUrl: null,
              upvotes: voteCounts.upvotes,
              downvotes: voteCounts.downvotes,
              totalVotes: voteCounts.upvotes + voteCounts.downvotes,
              comments: 0,
              userVote: null,
              lastUpdated: new Date().toISOString(),
              votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
                Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
              content: upsertedArticle.content || `Discussion about: ${title}`,
              newsSource: upsertedArticle.source || 'Politix Discussion',
              newsUrl: upsertedArticle.url || `#${postId}`,
              createdAt: upsertedArticle.published_at || new Date().toISOString(),
              createdFromTitle: true // Flag to indicate this was created from title
            };

            return NextResponse.json(createdArticle);
          }
        }
      }
    } catch (createError) {
    }

    // ONLY show archived if we've exhausted all options and there are votes
    // This means the article truly doesn't exist anywhere but votes were cast
    try {
      const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
      let voteCounts = { upvotes: 0, downvotes: 0 };
      if (voteResponse.ok) {
        const voteData = await voteResponse.json();
        voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
      }
      
      // Only return archived if there are actual votes (meaning article existed before)
      if (voteCounts.upvotes > 0 || voteCounts.downvotes > 0) {
        const basicArticle = {
          id: postId,
          title: 'Article (Archived)',
          description: 'This article is no longer available in the current news feed, but voting data is preserved.',
          source: {
            name: 'Archived Article'
          },
          url: '#',
          publishedAt: new Date().toISOString(),
          category: 'politics',
          imageUrl: null,
          upvotes: voteCounts.upvotes,
          downvotes: voteCounts.downvotes,
          totalVotes: voteCounts.upvotes + voteCounts.downvotes,
          comments: 0,
          userVote: null,
          lastUpdated: new Date().toISOString(),
          votePercentage: voteCounts.upvotes + voteCounts.downvotes > 0 ? 
            Math.round((voteCounts.upvotes / (voteCounts.upvotes + voteCounts.downvotes)) * 100) : 0,
          content: 'This article is no longer available in the current news feed, but voting data is preserved.',
          newsSource: 'Archived Article',
          newsUrl: '#',
          createdAt: new Date().toISOString(),
          isArchived: true
        };

        return NextResponse.json(basicArticle);
      }
    } catch (voteError) {
    }

    // If not found anywhere, return 404
    return NextResponse.json({ 
      error: 'Article not found' 
    }, { status: 404 });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Failed to fetch article' 
    }, { status: 500 });
  }
}