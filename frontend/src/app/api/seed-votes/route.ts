import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAuth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    // Security: Require authentication and admin secret key
    const authResult = await getAuth(request);
    const userId = authResult?.userId;
    
    // Check for admin secret key in headers first (doesn't consume request body)
    const headerAdminKey = request.headers.get('x-admin-key');
    
    // Then check request body if no header key
    let bodyAdminKey = null;
    if (!headerAdminKey) {
      try {
        const body = await request.json();
        bodyAdminKey = body?.adminKey;
        // Note: We can't re-read the body later, but that's okay since we only need it for auth
      } catch (e) {
        // Body might not be JSON or might be empty, that's okay
      }
    }
    
    const adminKey = headerAdminKey || bodyAdminKey;
    const expectedAdminKey = process.env.ADMIN_SECRET_KEY || process.env.SEED_SECRET_KEY;
    
    // Require either: authenticated user OR valid admin secret key
    if (!userId && !adminKey) {
      return NextResponse.json({ 
        success: false, 
        error: 'Authentication required. Provide either Clerk auth or admin secret key.' 
      }, { status: 401 });
    }
    
    // If admin key provided, validate it
    if (adminKey && adminKey !== expectedAdminKey) {
      return NextResponse.json({ 
        success: false, 
        error: 'Invalid admin key' 
      }, { status: 403 });
    }
    
    // If no admin key expected but user provided one, or vice versa, be strict
    if (expectedAdminKey && !adminKey && !userId) {
      return NextResponse.json({ 
        success: false, 
        error: 'Admin key required' 
      }, { status: 401 });
    }
    
    
    // 1. Seed Presidential Approval Rating votes (5 approve, 8 disapprove)
    const approvalArticleId = '00000000-0000-0000-0000-000000000001';
    
    // Seed a small number of votes: 5 approve, 8 disapprove = 5/13 = ~38% approval
    const approveVotes = 5;
    const disapproveVotes = 8;
    
    // Clear existing fake votes for approval rating (only fake ones, keep real user votes)
    await supabase
      .from('votes')
      .delete()
      .eq('article_id', approvalArticleId)
      .like('user_id', 'fake-%');
    
    
    // Insert approve votes
    const approveUserIds = Array.from({ length: approveVotes }, (_, i) => ({
      article_id: approvalArticleId,
      user_id: `fake-approve-user-${i}`,
      vote_type: 1
    }));
    await supabase.from('votes').insert(approveUserIds);
    
    
    // Insert disapprove votes
    const disapproveUserIds = Array.from({ length: disapproveVotes }, (_, i) => ({
      article_id: approvalArticleId,
      user_id: `fake-disapprove-user-${i}`,
      vote_type: -1
    }));
    await supabase.from('votes').insert(disapproveUserIds);
    
    
    // 2. Seed article votes for news articles from the API
    
    let articleVoteCount = 0;
    
    try {
      // Fetch articles from the news cache API
      const newsResponse = await fetch('https://www.debatepolitix.com/api/news-cache/cached');
      const newsData = await newsResponse.json();
      
      if (newsData.success && newsData.data.articles) {
        const articles = newsData.data.articles;
        
        
        for (const article of articles) {
          // Skip message cards
          if (article.isMessageCard) continue;
          
          // Random votes between 10-30 upvotes and 0-10 downvotes
          const upvotes = Math.floor(Math.random() * 21) + 10; // 10-30
          const downvotes = Math.floor(Math.random() * 11); // 0-10
          
          // Clear existing votes for this article
          await supabase
            .from('article_votes')
            .delete()
            .eq('article_id', article.id);
          
          // Insert upvotes
          const upvoteData = Array.from({ length: upvotes }, (_, i) => ({
            article_id: article.id,
            user_id: `fake-news-${article.id.substring(0, 8)}-upvote-${i}`,
            vote_value: 1
          }));
          await supabase.from('article_votes').insert(upvoteData);
          
          // Insert downvotes
          const downvoteData = Array.from({ length: downvotes }, (_, i) => ({
            article_id: article.id,
            user_id: `fake-news-${article.id.substring(0, 8)}-downvote-${i}`,
            vote_value: -1
          }));
          await supabase.from('article_votes').insert(downvoteData);
          
          articleVoteCount++;
          
        }
      }
    } catch (error) {
      // Error fetching news articles - continue silently
    }
    
    return NextResponse.json({ 
      success: true,
      message: 'Votes seeded successfully!',
      results: {
        approvalRating: {
          approve: approveVotes,
          disapprove: disapproveVotes,
          total: approveVotes + disapproveVotes,
          percentage: Math.round((approveVotes / (approveVotes + disapproveVotes)) * 100)
        },
        newsArticlesSeeded: articleVoteCount
      }
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to seed votes',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
