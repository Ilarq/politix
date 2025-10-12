import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const commentId = searchParams.get('commentId');
    const userIdParam = searchParams.get('userId');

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
      return NextResponse.json({ error: 'Comment ID is required' }, { status: 400 });
    }

    // Get vote counts for the comment
    const { data: votes, error: votesError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (votesError) {
      console.error('Error fetching comment votes:', votesError);
      return NextResponse.json({ error: 'Failed to fetch votes' }, { status: 500 });
    }

    // Calculate vote counts
    const upvotes = votes.filter(v => v.vote_type === 1).length;
    const downvotes = votes.filter(v => v.vote_type === -1).length;

    // Get user's vote
    const { data: userVote, error: userVoteError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .single();

    const userVoteValue = userVoteError ? 0 : userVote.vote_type;

    return NextResponse.json({
      upvotes,
      downvotes,
      userVote: userVoteValue
    });
  } catch (error) {
    console.error('Error in comment votes API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { commentId, voteValue } = body;

    console.log('Comment votes API POST - Request body:', { commentId, voteValue, body });

    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Comment votes API POST - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Comment votes API POST - Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
      console.log('Using user ID from request:', userId);
    } else {
      console.log('Using Clerk user ID:', userId);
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

    console.log('Attempting to upsert vote:', { userId, commentId, voteValue });
    
    const { error } = await supabase
      .from('comment_votes')
      .upsert({
        user_id: userId,
        comment_id: commentId,
        vote_type: voteValue,
        created_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,comment_id'
      });

    if (error) {
      console.error('Error saving comment vote:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      return NextResponse.json({ error: 'Failed to save vote', details: error }, { status: 500 });
    }

    // Get updated vote counts after voting
    const { data: votes, error: votesError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (votesError) {
      console.error('Error fetching updated votes:', votesError);
      return NextResponse.json({ error: 'Failed to fetch updated votes' }, { status: 500 });
    }

    // Calculate updated vote counts
    const upvotes = votes.filter(v => v.vote_type === 1).length;
    const downvotes = votes.filter(v => v.vote_type === -1).length;

    return NextResponse.json({ 
      success: true,
      upvotes,
      downvotes,
      userVote: voteValue
    });
  } catch (error) {
    console.error('Error in comment votes API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
