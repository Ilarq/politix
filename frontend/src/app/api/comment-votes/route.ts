import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    console.log('=== COMMENT VOTES API GET DEBUG START ===');
    const { searchParams } = new URL(request.url);
    const commentId = searchParams.get('commentId');
    const userIdParam = searchParams.get('userId');

    console.log('GET request params:', { commentId, userIdParam });

    // Get user ID from Clerk authentication or URL params
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Comment votes API GET - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Comment votes API GET - Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no authenticated user ID, get from URL params (for anonymous users)
    if (!userId) {
      userId = userIdParam || 'temp-anonymous-' + Date.now();
      console.log('Using user ID from URL params:', userId);
    } else {
      console.log('Using Clerk user ID:', userId);
    }

    if (!commentId) {
      console.log('ERROR: No commentId provided');
      return NextResponse.json({ error: 'Comment ID is required' }, { status: 400 });
    }

    // Check Supabase connection
    if (!supabase) {
      console.log('ERROR: Supabase not configured');
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Fetching votes for comment:', commentId);

    // Get vote counts for the comment
    const { data: votes, error: votesError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (votesError) {
      console.error('Error fetching comment votes:', votesError);
      return NextResponse.json({ error: 'Failed to fetch votes' }, { status: 500 });
    }

    console.log('Fetched votes from Supabase:', votes);

    // Calculate vote counts (database uses INTEGER format)
    const upvotes = votes.filter(v => v.vote_type === 1).length;
    const downvotes = votes.filter(v => v.vote_type === -1).length;

    console.log('Calculated vote counts - upvotes:', upvotes, 'downvotes:', downvotes);

    // Get user's vote
    const { data: userVote, error: userVoteError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .single();

    const userVoteValue = userVoteError ? 0 : userVote.vote_type;

    console.log('User vote:', userVoteValue);

    const result = {
      upvotes,
      downvotes,
      userVote: userVoteValue
    };

    console.log('Returning result:', result);
    console.log('=== COMMENT VOTES API GET DEBUG END ===');
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in comment votes API:', error);
    console.log('=== COMMENT VOTES API GET DEBUG END (ERROR) ===');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { commentId, voteValue } = body;

    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // Continue with fallback
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    if (!commentId || voteValue === undefined) {
      return NextResponse.json({ error: 'Comment ID and vote value are required' }, { status: 400 });
    }

    if (![-1, 0, 1].includes(voteValue)) {
      return NextResponse.json({ error: 'Invalid vote value' }, { status: 400 });
    }

    // Use integer vote value directly
    const voteTypeInt = voteValue;
    
    // Check Supabase connection
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }
    
    // Handle the case where voteValue is 0 (remove vote)
    if (voteValue === 0) {
      const { error: deleteError } = await supabase
        .from('comment_votes')
        .delete()
        .eq('comment_id', commentId)
        .eq('user_id', userId);

      if (deleteError) {
        return NextResponse.json({ error: 'Failed to remove vote', details: deleteError }, { status: 500 });
      }
    } else {
      // Use upsert for better performance - single operation instead of check + insert/update
      const { error: upsertError } = await supabase
        .from('comment_votes')
        .upsert({
          user_id: userId,
          comment_id: commentId,
          vote_type: voteTypeInt
        }, {
          onConflict: 'user_id,comment_id'
        });

      if (upsertError) {
        return NextResponse.json({ error: 'Failed to save vote', details: upsertError }, { status: 500 });
      }
    }

    // Get updated vote counts efficiently with a single query
    const { data: votes, error: votesError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (votesError) {
      return NextResponse.json({ error: 'Failed to fetch updated votes' }, { status: 500 });
    }

    // Calculate updated vote counts
    const upvotes = votes.filter(v => v.vote_type === 1).length;
    const downvotes = votes.filter(v => v.vote_type === -1).length;

    const result = { 
      success: true,
      upvotes,
      downvotes,
      userVote: voteValue
    };
    
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in comment votes API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
