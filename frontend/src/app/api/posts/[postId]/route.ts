import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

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

    console.log(`Fetching article with ID: ${postId}`);

    // First, try to fetch from Supabase database
    if (supabase && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      console.log(`Searching Supabase for article ID: ${postId}`);
      
      // Check if postId is a valid UUID format
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const isValidUUID = uuidRegex.test(postId);
      
      console.log(`PostId UUID validation:`, { postId, isValidUUID });
      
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
        console.log(`Supabase query failed for non-UUID ID: ${postId}, error:`, articleError);
      }

      console.log(`Supabase query result:`, { article, articleError });

      if (!articleError && article) {
        console.log(`Found article in Supabase: ${article.title}`);
        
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
    console.log(`Article not found in Supabase, trying news API for: ${postId}`);
    
    try {
      const newsResponse = await fetch(`${request.nextUrl.origin}/api/news`);
      if (newsResponse.ok) {
        const newsData = await newsResponse.json();
        const article = newsData.articles?.find((a: any) => a.id === postId);
        
        if (article) {
          console.log(`Found article in news API: ${article.title}`);
          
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
    console.log(`Article not found in news API, trying to fetch from search API for: ${postId}`);
    
    try {
      // Try to get the article from search API using the article ID
      // First try searching for the ID directly
      const searchResponse = await fetch(`${request.nextUrl.origin}/api/search?q=${encodeURIComponent(postId)}`);
      if (searchResponse.ok) {
        const searchData = await searchResponse.json();
        const article = searchData.results?.find((a: any) => a.id === postId);
        
        if (article) {
          console.log(`Found article in search API: ${article.title}`);
          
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
      console.log(`Article not found by ID search, trying keyword search for: ${postId}`);
      
      // Extract potential keywords from the article ID (this is a heuristic approach)
      // For news articles, we can try searching for common political terms
      const commonTerms = ['trump', 'biden', 'charlie', 'kirk', 'election', 'politics', 'news'];
      for (const term of commonTerms) {
        const keywordSearchResponse = await fetch(`${request.nextUrl.origin}/api/search?q=${encodeURIComponent(term)}`);
        if (keywordSearchResponse.ok) {
          const keywordSearchData = await keywordSearchResponse.json();
          const article = keywordSearchData.results?.find((a: any) => a.id === postId);
          
          if (article) {
            console.log(`Found article in keyword search (${term}): ${article.title}`);
            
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

    // If not found in search API, check for vote data and return archived article
    console.log(`Article not found in search API, checking for vote data for: ${postId}`);
    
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
        console.log(`Found vote data for article ${postId}, returning basic article structure`);
        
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
    console.log(`Article not found anywhere: ${postId}`);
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