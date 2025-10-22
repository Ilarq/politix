import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

// Generate consistent article ID (same as search API)
function generateArticleId(title: string, url: string): string {
  const combined = `${title}-${url}`;
  const hash = crypto.createHash('md5').update(combined).digest('hex');
  return `news-${hash.substring(0, 16).toUpperCase()}`;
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


    // First, try to fetch from Supabase database
    if (supabase && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      
      // Check if postId is a valid UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const isValidUUID = uuidRegex.test(postId);
      
      
      let article = null;
      let articleError = null;
      
      // Try to query Supabase regardless of UUID format
      const result = await supabase
        .from('articles')
        .select('*')
        .eq('id', postId)
        .not('title', 'like', '%_CACHE')
        .single();
      
      article = result.data;
      articleError = result.error;
      
      if (articleError && !isValidUUID) {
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

    // If not found in Supabase, try to fetch from the news API
    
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
      console.error('Error fetching from news API:', newsError);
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
      console.error('Error fetching from search API:', searchError);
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
            console.log('Found article in comprehensive search:', article);
            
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
      console.error('Error in comprehensive search:', comprehensiveSearchError);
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
        console.log('Found article in fallback content:', fallbackArticle);
        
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
      console.error('Error in fallback content lookup:', fallbackError);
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
          console.log('Found article details in article_details table:', articleDetails);
          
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
      console.error('Error fetching from article_details table:', detailsError);
    }

    // If not found in article_details, check for vote data and return archived article
    try {
      // Get vote counts from the vote storage
      const voteResponse = await fetch(`${request.nextUrl.origin}/api/vote/${postId}`);
      let voteCounts = { upvotes: 0, downvotes: 0 };
      if (voteResponse.ok) {
        const voteData = await voteResponse.json();
        voteCounts = { upvotes: voteData.upvotes || 0, downvotes: voteData.downvotes || 0 };
      }
      
      // If there are votes, return a basic article structure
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
          // Additional fields for compatibility
          content: 'This article is no longer available in the current news feed, but voting data is preserved.',
          newsSource: 'Archived Article',
          newsUrl: '#',
          createdAt: new Date().toISOString(),
          isArchived: true
        };

        return NextResponse.json(basicArticle);
      }
    } catch (voteError) {
      console.error('Error fetching vote data:', voteError);
    }

    // If not found anywhere, return 404
    return NextResponse.json({ 
      error: 'Article not found' 
    }, { status: 404 });

  } catch (error) {
    console.error('Error fetching article:', error);
    return NextResponse.json({ 
      error: 'Failed to fetch article' 
    }, { status: 500 });
  }
}