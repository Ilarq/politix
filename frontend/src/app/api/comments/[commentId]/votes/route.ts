import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export async function GET(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;

    console.log(`GET - Fetching votes for comment ${commentId}`);

    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Get vote counts from Supabase
    const { data: votes, error } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (error) {
      console.error('Error fetching comment votes:', error);
      return NextResponse.json({ error: 'Failed to fetch votes' }, { status: 500 });
    }

    console.log(`GET - Found ${votes?.length || 0} votes for comment ${commentId}:`, votes);

    // Calculate totals
    let upvotes = 0;
    let downvotes = 0;
    
    votes?.forEach(vote => {
      if (vote.vote_type === 'upvote') upvotes++;
      else if (vote.vote_type === 'downvote') downvotes++;
    });

    console.log(`GET - Calculated totals for comment ${commentId}: upvotes=${upvotes}, downvotes=${downvotes}`);
    
    const result = {
      commentId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote: null, // null, 'upvote', or 'downvote'
      lastUpdated: new Date(),
    };

    console.log(`GET - Returning vote data for comment ${commentId}:`, result);
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('Error fetching comment votes:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    const body = await request.json();
    const value = body.value; // 1 for upvote, -1 for downvote
    const userId = body.userId || 'anonymous-user';

    console.log(`Received vote for comment ${commentId}: ${value} from user ${userId}`);
    console.log('Comment vote request body:', body);

    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Determine vote type
    const voteType = value === 1 ? 'upvote' : 'downvote';

    // First, delete any existing vote from this user for this comment
    const { error: deleteError } = await supabase
      .from('comment_votes')
      .delete()
      .eq('comment_id', commentId)
      .eq('user_id', userId);

    if (deleteError) {
      console.error('Error deleting existing vote:', deleteError);
    }

    // Insert the new vote
    const { error: insertError } = await supabase
      .from('comment_votes')
      .insert({
        comment_id: commentId,
        user_id: userId,
        vote_type: voteType
      });

    if (insertError) {
      console.error('Error inserting vote:', insertError);
      return NextResponse.json({ error: 'Failed to record vote' }, { status: 500 });
    }

    console.log(`Successfully inserted vote for comment ${commentId}`);

    // Get updated vote counts
    const { data: votes, error: fetchError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (fetchError) {
      console.error('Error fetching updated votes:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch updated votes' }, { status: 500 });
    }

    console.log(`Fetched ${votes?.length || 0} votes for comment ${commentId}:`, votes);

    // Calculate totals
    let upvotes = 0;
    let downvotes = 0;
    
    votes?.forEach(vote => {
      if (vote.vote_type === 'upvote') upvotes++;
      else if (vote.vote_type === 'downvote') downvotes++;
    });

    console.log(`Calculated totals for comment ${commentId}: upvotes=${upvotes}, downvotes=${downvotes}`);

    const response = { 
      success: true, 
      message: 'Vote recorded successfully.',
      commentId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes
    };

    console.log('Comment vote API response:', response);
    return NextResponse.json(response);
  } catch (error) {
    console.error('Error processing comment vote:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

