import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';
import { xpUpvoteDelta, isClerkUserId } from '@/lib/server-xp';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    const body = await request.json();
    
    // Handle different vote type formats
    let voteType = null;
    if (body.voteType === 'upvote') {
      voteType = 'upvote';
    } else if (body.voteType === 'downvote') {
      voteType = 'downvote';
    } else if (body.vote === 'upvote') {
      voteType = 'upvote';
    } else if (body.vote === 'downvote') {
      voteType = 'downvote';
    } else if (body.value === 1) {
      voteType = 'upvote';
    } else if (body.value === -1) {
      voteType = 'downvote';
    }
    
    if (!voteType) {
      return NextResponse.json({ error: 'Invalid vote type' }, { status: 400 });
    }

    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
    } else {
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const { data: commentRow } = await supabase
      .from('comments')
      .select('user_id')
      .eq('id', commentId)
      .maybeSingle();
    const authorId = commentRow?.user_id ?? null;

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Convert vote type to text format expected by database
    const voteTypeText = voteType;

    // Check if user already voted on this comment
    const { data: existingVote, error: checkError } = await supabase
      .from('comment_votes')
      .select('*')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .single();

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116 means no rows found
      return NextResponse.json({ error: 'Failed to check existing vote' }, { status: 500 });
    }

    const previousValue = existingVote
      ? existingVote.vote_type === 'upvote'
        ? 1
        : -1
      : null;

    if (existingVote) {
      // Update existing vote
      if (existingVote.vote_type === voteTypeText) {
        // Same vote type - remove the vote
        const { error: deleteError } = await supabase
          .from('comment_votes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', userId);

        if (deleteError) {
          return NextResponse.json({ error: 'Failed to remove vote' }, { status: 500 });
        }
      } else {
        // Different vote type - update the vote
        const { error: updateError } = await supabase
          .from('comment_votes')
          .update({ vote_type: voteTypeText })
          .eq('comment_id', commentId)
          .eq('user_id', userId);

        if (updateError) {
          return NextResponse.json({ error: 'Failed to update vote' }, { status: 500 });
        }
      }
    } else {
      // Create new vote
      const { error: insertError } = await supabase
        .from('comment_votes')
        .insert({
          comment_id: commentId,
          user_id: userId,
          vote_type: voteTypeText
        });

      if (insertError) {
        return NextResponse.json({ error: 'Failed to insert vote' }, { status: 500 });
      }
    }

    // Get updated vote counts
    const { data: voteCounts, error: countError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (countError) {
      return NextResponse.json({ error: 'Failed to fetch vote counts' }, { status: 500 });
    }

    const upvotes = voteCounts?.filter(v => v.vote_type === 'upvote').length || 0;
    const downvotes = voteCounts?.filter(v => v.vote_type === 'downvote').length || 0;
    const totalVotes = upvotes + downvotes;
    const netScore = upvotes - downvotes;

    // Get user's current vote status
    const { data: userVoteData } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .maybeSingle();

    const userVote = userVoteData?.vote_type === 'upvote' ? 1 : userVoteData?.vote_type === 'downvote' ? -1 : null;

    const newValue =
      userVote === 1 ? 1 : userVote === -1 ? -1 : 0;

    if (isClerkUserId(authorId) && isClerkUserId(userId)) {
      await xpUpvoteDelta({
        authorId,
        voterId: userId,
        previousValue,
        newValue,
      });
    }

    return NextResponse.json({
      success: true,
      upvotes,
      downvotes,
      totalVotes,
      netScore,
      userVote,
      votePercentage: totalVotes > 0 ? Math.round((upvotes / totalVotes) * 100) : 0
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    
    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
    }
    
    // If no authenticated user ID, get from URL params (for anonymous users)
    if (!userId) {
      const { searchParams } = new URL(request.url);
      userId = searchParams.get('userId') || 'temp-anonymous-' + Date.now();
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get vote counts
    const { data: voteCounts, error: countError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (countError) {
      return NextResponse.json({ error: 'Failed to fetch vote counts' }, { status: 500 });
    }

    const upvotes = voteCounts?.filter(v => v.vote_type === 'upvote').length || 0;
    const downvotes = voteCounts?.filter(v => v.vote_type === 'downvote').length || 0;
    const totalVotes = upvotes + downvotes;
    const netScore = upvotes - downvotes;

    // Get user's current vote status
    const { data: userVoteData } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .single();

    const userVote = userVoteData?.vote_type === 'upvote' ? 1 : userVoteData?.vote_type === 'downvote' ? -1 : null;

    return NextResponse.json({
      success: true,
      upvotes,
      downvotes,
      totalVotes,
      netScore,
      userVote,
      votePercentage: totalVotes > 0 ? Math.round((upvotes / totalVotes) * 100) : 0
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

