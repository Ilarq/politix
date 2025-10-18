import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase } from '@/lib/supabase';

// Cache duration: 10 minutes (600 seconds) to match main news feed
const CACHE_DURATION = 10 * 60 * 1000; // 10 minutes in milliseconds

export async function GET(request: Request) {
  try {
    if (!supabase) {
      console.error('Supabase not configured');
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // Check for cached Top 3 articles
    const { data: cachedData, error: cacheError } = await supabase
      .from('articles')
      .select('*')
      .eq('title', 'TOP3_CACHE')
      .single();

    if (!cacheError && cachedData) {
      const cacheAge = Date.now() - new Date(cachedData.published_at).getTime();
      
      if (cacheAge < CACHE_DURATION) {
        const cachedArticles = JSON.parse(cachedData.content || '[]');
        return NextResponse.json({
          success: true,
          articles: cachedArticles
        });
      } else {
      }
    } else {
    }

    // Get the top 3 most upvoted articles from the database
    
    // Get votes from both voting systems (old and new)
    const [articleVotesResult, oldVotesResult] = await Promise.all([
      supabase.from('article_votes').select('article_id, vote_value'),
      supabase.from('votes').select('article_id, vote_type')
    ]);

    const articleVotesError = articleVotesResult.error;
    const oldVotesError = oldVotesResult.error;
    const articleVotes = articleVotesResult.data || [];
    const oldVotes = oldVotesResult.data || [];

    if (articleVotesError && oldVotesError) {
      console.error('Error fetching vote data from both tables:', articleVotesError, oldVotesError);
      return NextResponse.json({ 
        error: 'Failed to fetch vote data' 
      }, { status: 500 });
    }

    // Combine votes from both systems
    const allVotes = [
      ...articleVotes.map(v => ({ article_id: v.article_id, vote_value: v.vote_value })),
      ...oldVotes.map(v => ({ article_id: v.article_id, vote_value: v.vote_type }))
    ];

    if (allVotes.length === 0) {
      return NextResponse.json({
        success: true,
        articles: []
      });
    }

    // Group votes by article and calculate counts
    const articleVoteMap = new Map();
    
    allVotes.forEach((vote: any) => {
      const articleId = vote.article_id;
      
      if (!articleVoteMap.has(articleId)) {
        articleVoteMap.set(articleId, {
          id: articleId,
          title: 'Loading...',
          description: 'Loading article details...',
          source: {
            name: 'Unknown Source'
          },
          url: '#',
          publishedAt: new Date().toISOString(),
          category: 'politics',
          imageUrl: null,
          upvotes: 0,
          downvotes: 0,
          totalVotes: 0,
          comments: 0,
          userVote: null,
          lastUpdated: new Date().toISOString(),
          votePercentage: 0
        });
      }
      
      const articleData = articleVoteMap.get(articleId);
      if (vote.vote_value === 1) {
        articleData.upvotes++;
      } else if (vote.vote_value === -1) {
        articleData.downvotes++;
      }
      articleData.totalVotes = articleData.upvotes + articleData.downvotes;
      articleData.votePercentage = articleData.totalVotes > 0 
        ? Math.round((articleData.upvotes / articleData.totalVotes) * 100) 
        : 0;
    });

    // Get article details for each voted article
    const articleIds = Array.from(articleVoteMap.keys());
    
        // Fetch article details from article_details table
        let articlesData: any[] = [];
        try {
          const { data, error } = await supabase
            .from('article_details')
            .select('article_id, title, description, url, source_name, published_at, image_url, category')
            .in('article_id', articleIds);
          
          if (error) {
          } else {
            articlesData = data || [];
          }
        } catch (err) {
        }

    // Update article details for articles that were found
    articlesData.forEach((article: any) => {
      if (articleVoteMap.has(article.article_id)) {
        const articleData = articleVoteMap.get(article.article_id);
        articleData.title = article.title || 'No title';
        articleData.description = article.description || 'No description available';
        articleData.source = {
          name: article.source_name || 'Unknown Source'
        };
        articleData.url = article.url || '#';
        articleData.publishedAt = article.published_at || new Date().toISOString();
      }
    });

    // For articles without details, try to fetch from news API as fallback
    const articlesWithoutDetails = Array.from(articleVoteMap.entries())
      .filter(([_, articleData]) => articleData.title === 'Loading...')
      .map(([articleId, _]) => articleId);

    if (articlesWithoutDetails.length > 0) {
      try {
        // Try to fetch from the news API
        // Use environment variable or fallback to production URL
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://politix-kuwne953o-daniels-projects-38bcbc88.vercel.app';
        const newsResponse = await fetch(`${baseUrl}/api/news`);
        if (newsResponse.ok) {
          const newsData = await newsResponse.json();
          const newsArticles = newsData.articles || [];
          
          
          articlesWithoutDetails.forEach(articleId => {
            const foundArticle = newsArticles.find((a: any) => a.id === articleId);
            if (foundArticle && articleVoteMap.has(articleId)) {
              const articleData = articleVoteMap.get(articleId);
              articleData.title = foundArticle.title || 'No title';
              articleData.description = foundArticle.description || 'No description available';
              articleData.source = { name: foundArticle.source?.name || 'Unknown Source' };
              articleData.url = foundArticle.url || '#';
              articleData.publishedAt = foundArticle.publishedAt || new Date().toISOString();
            }
          });
        } else {
        }
      } catch (err) {
      }
    }

    // Final fallback for any remaining articles without details
    articleVoteMap.forEach((articleData, articleId) => {
      if (articleData.title === 'Loading...') {
        // Only handle news articles (IDs starting with "news")
        if (articleId.startsWith('news')) {
          // Try to extract a more meaningful title from the ID
          const idPart = articleId.substring(4); // Remove 'news-' prefix
          if (idPart.length >= 8) {
            // Use a more descriptive fallback title that indicates we couldn't fetch the real title
            articleData.title = `Voted Article (${idPart.substring(0, 8)})`;
            articleData.description = `This article has received votes from the community. Unable to fetch full details due to database schema constraints.`;
            articleData.source = { name: 'Community Voted' };
            articleData.url = '#';
          } else {
            // Skip articles with very short or invalid IDs
            articleVoteMap.delete(articleId);
          }
        } else {
          // Skip non-news articles (discussions) - they won't be included in the final results
          articleVoteMap.delete(articleId);
        }
      }
    });

    // Filter to only include news articles (IDs starting with "news")
    const newsArticles = Array.from(articleVoteMap.entries())
      .filter(([articleId, _]) => articleId.startsWith('news'))
      .map(([_, articleData]) => articleData);

    // Convert to array and sort by upvotes (highest first), then take top 3
    const processedArticles = newsArticles
      .sort((a: any, b: any) => b.upvotes - a.upvotes)
      .slice(0, 3); // Get top 3 articles

    
    // Log details about the articles for debugging
    processedArticles.forEach((article, index) => {
        id: article.id,
        title: article.title,
        upvotes: article.upvotes,
        downvotes: article.downvotes,
        source: article.source?.name
      });
    });

    // Cache the processed Top 3 articles
    const cacheId = crypto.createHash('md5').update('top3-cache').digest('hex');
    const cacheData = {
      id: cacheId,
      title: 'TOP3_CACHE',
      content: JSON.stringify(processedArticles),
      source: 'Database Votes',
      url: '#top3-cache',
      published_at: new Date().toISOString()
    };

    await supabase
      .from('articles')
      .upsert(cacheData);

    return NextResponse.json({
      success: true,
      articles: processedArticles
    });

  } catch (error) {
    console.error('Error fetching Top 3 articles:', error);
    
    // Try to serve cached data as fallback
    try {
      if (supabase) {
        const { data: cachedData } = await supabase
          .from('articles')
          .select('content')
          .eq('title', 'TOP3_CACHE')
          .single();
        
        if (cachedData) {
          const cachedArticles = JSON.parse(cachedData.content || '[]');
          return NextResponse.json({
            success: true,
            articles: cachedArticles,
            fallback: true
          });
        }
      }
    } catch (fallbackError) {
      console.error('Fallback cache error:', fallbackError);
    }
    
    return NextResponse.json({ 
      error: 'Failed to fetch Top 3 articles' 
    }, { status: 500 });
  }
}