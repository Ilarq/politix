import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    let userId: string | null = null;
    
    try {
      const authResult = await auth();
      userId = authResult?.userId || null;
    } catch (authError) {
      // In development, continue without authentication
      userId = null;
    }

    const { searchParams } = new URL(request.url);
    const articleId = searchParams.get('articleId');

    if (!articleId) {
      return NextResponse.json({ error: 'Article ID is required' }, { status: 400 });
    }

    // Get vote counts for the article (always available)
    let { data: votes, error: votesError } = await supabase
      .from('article_votes')
      .select('vote_value')
      .eq('article_id', articleId);

    if (votesError) {
      return NextResponse.json({ error: 'Failed to fetch votes' }, { status: 500 });
    }

    // TEMPORARILY DISABLED: Auto-seeding fake votes for articles
    // Articles will now appear with 0-0 votes
    // if (!votes || votes.length === 0) {
    //   try {
    //     const upvotesToSeed = Math.floor(Math.random() * 21) + 10; // 10-30
    //     const downvotesToSeed = Math.floor(Math.random() * 11); // 0-10

    //     const upvoteRows = Array.from({ length: upvotesToSeed }, (_, i) => ({
    //       article_id: articleId,
    //       user_id: `fake-seed-${articleId.substring(0, 8)}-u-${i}`,
    //       vote_value: 1
    //     }));
    //     const downvoteRows = Array.from({ length: downvotesToSeed }, (_, i) => ({
    //       article_id: articleId,
    //       user_id: `fake-seed-${articleId.substring(0, 8)}-d-${i}`,
    //       vote_value: -1
    //     }));

    //     if (upvoteRows.length > 0) {
    //       await supabase.from('article_votes').insert(upvoteRows);
    //     }
    //     if (downvoteRows.length > 0) {
    //       await supabase.from('article_votes').insert(downvoteRows);
    //     }

    //     // Re-fetch votes after seeding
    //     const reseed = await supabase
    //       .from('article_votes')
    //       .select('vote_value')
    //       .eq('article_id', articleId);
    //     if (!reseed.error && reseed.data) {
    //       votes = reseed.data;
    //     }
    //   } catch (seedError) {
    //   }
    // }

    // Calculate vote counts
    const safeVotes = votes || [];
    const upvotes = safeVotes.filter(v => v.vote_value === 1).length;
    const downvotes = safeVotes.filter(v => v.vote_value === -1).length;

    // Get user's vote (only if authenticated)
    let userVoteValue = 0;
    if (userId) {
      const { data: userVote, error: userVoteError } = await supabase
        .from('article_votes')
        .select('vote_value')
        .eq('article_id', articleId)
        .eq('user_id', userId)
        .single();

      userVoteValue = userVoteError ? 0 : userVote.vote_value;
    }

    return NextResponse.json({
      upvotes,
      downvotes,
      userVote: userVoteValue
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    
    try {
      const authResult = await auth();
      userId = authResult?.userId || null;
    } catch (authError) {
      // In development, continue without authentication
      userId = null;
    }
    
    // Parse request body once
    const body = await request.json();
    const { articleId, voteValue } = body;
    
    // If no authenticated user ID, try to get from request body (for anonymous users)
    if (!userId) {
      userId = body.userId || null;
    }
    
    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    if (!articleId || voteValue === undefined) {
      return NextResponse.json({ error: 'Article ID and vote value are required' }, { status: 400 });
    }

    if (![-1, 0, 1].includes(voteValue)) {
      return NextResponse.json({ error: 'Invalid vote value' }, { status: 400 });
    }

    const { error } = await supabase
      .from('article_votes')
      .upsert({
        user_id: userId,
        article_id: articleId,
        vote_value: voteValue,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,article_id'
      });

    if (error) {
      return NextResponse.json({ error: 'Failed to save vote' }, { status: 500 });
    }

    // Get updated vote counts
    const { data: votes, error: votesError } = await supabase
      .from('article_votes')
      .select('vote_value')
      .eq('article_id', articleId);

    if (votesError) {
      return NextResponse.json({ error: 'Failed to fetch updated votes' }, { status: 500 });
    }

    // Calculate updated vote counts
    const upvotes = votes.filter(v => v.vote_value === 1).length;
    const downvotes = votes.filter(v => v.vote_value === -1).length;

    // Get user's current vote
    const { data: userVote, error: userVoteError } = await supabase
      .from('article_votes')
      .select('vote_value')
      .eq('article_id', articleId)
      .eq('user_id', userId)
      .single();

    const userVoteValue = userVoteError ? 0 : userVote.vote_value;

    return NextResponse.json({ 
      success: true,
      upvotes,
      downvotes,
      userVote: userVoteValue
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
