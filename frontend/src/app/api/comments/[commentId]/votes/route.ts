import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth } from '@clerk/nextjs/server';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

// Generate a deterministic UUID from a string (same as article voting)
function generateDeterministicUUID(input: string): string {
  // Use crypto.createHash for better UUID generation
  const hash = crypto.createHash('md5').update(input).digest('hex');
  
  // Format as proper UUID: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    const { searchParams } = new URL(request.url);
    const clientUserId = searchParams.get('userId');

    // Get the actual user ID from Clerk authentication
    let actualUserId = clientUserId; // Default to client-provided userId for anonymous users
    
    try {
      const authResult = await auth();
      if (authResult?.userId) {
        actualUserId = authResult.userId;
      } else if (clientUserId) {
      } else {
      }
    } catch (authError) {
    }

    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Convert comment ID to UUID for Supabase compatibility
    // If commentId is already a UUID, use it directly, otherwise generate one
    const commentUuid = commentId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) 
      ? commentId 
      : generateDeterministicUUID(commentId);

    // Get vote counts from Supabase using the comment_votes table
    const { data: votes, error } = await supabase
      .from('comment_votes')
      .select('vote_type, user_id')
      .eq('comment_id', commentId);

    if (error) {
      console.error('Error fetching comment votes:', error);
      return NextResponse.json({ error: 'Failed to fetch votes' }, { status: 500 });
    }


    // Calculate totals
    let upvotes = 0;
    let downvotes = 0;
    let userVote = null;
    
    votes?.forEach(vote => {
      if (vote.vote_type === 1) upvotes++;
      else if (vote.vote_type === -1) downvotes++;
      
      // Check if this is the current user's vote
      if (actualUserId && vote.user_id === actualUserId) {
        userVote = vote.vote_type;
      }
    });

    
    const result = {
      commentId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote, // 1 for upvote, -1 for downvote, null for no vote
      lastUpdated: new Date(),
    };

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
    const clientUserId = body.userId || 'anonymous-user';


    // Get the actual user ID from Clerk authentication
    let actualUserId = clientUserId; // Default to client-provided userId for anonymous users
    
    try {
      const authResult = await auth();
      if (authResult?.userId) {
        actualUserId = authResult.userId;
      } else if (clientUserId) {
      } else {
      }
    } catch (authError) {
    }

    if (!actualUserId) {
      return NextResponse.json({
        error: 'User ID is required'
      }, { status: 400 });
    }

    if (!supabase) {
      console.error('Supabase not configured - v2');
      return NextResponse.json({
        error: 'Database not configured - v2'
      }, { status: 500 });
    }

    // Use integer vote value directly (database expects INTEGER)
    const voteTypeInt = value;

    // Check if user already has a vote for this comment
    const { data: existingVote, error: existingVoteError } = await supabase
      .from('comment_votes')
      .select('id, vote_type')
      .eq('comment_id', commentId)
      .eq('user_id', actualUserId)
      .single();


    if (existingVoteError && existingVoteError.code !== 'PGRST116') {
      console.error('Existing vote check error:', existingVoteError);
      return NextResponse.json({ 
        error: 'Failed to check existing vote', 
        details: existingVoteError,
        success: false 
      }, { status: 500 });
    }

    if (existingVote) {
      // User already has a vote
      if (existingVote.vote_type === voteTypeInt) {
        // Same vote clicked again - remove it (toggle off)
        const { error: deleteError } = await supabase
          .from('comment_votes')
          .delete()
          .eq('id', existingVote.id);
      
        if (deleteError) {
          console.error('Delete vote error:', deleteError);
          return NextResponse.json({ 
            error: 'Failed to remove vote', 
            details: deleteError,
            success: false 
          }, { status: 500 });
        }
      } else {
        // Different vote - update the existing vote
        const { error: updateError } = await supabase
          .from('comment_votes')
          .update({ vote_type: voteTypeInt })
          .eq('id', existingVote.id);
      
        if (updateError) {
          console.error('Update vote error:', updateError);
          return NextResponse.json({ 
            error: 'Failed to update vote', 
            details: updateError,
            success: false 
          }, { status: 500 });
        }
      }
    } else {
      // No existing vote - create new vote
      const { error: insertError } = await supabase
        .from('comment_votes')
        .insert({
          comment_id: commentId,
          user_id: actualUserId,
          vote_type: voteTypeInt
        });
    
      if (insertError) {
        console.error('Insert vote error:', insertError);
        return NextResponse.json({ 
          error: 'Failed to record vote', 
          details: insertError,
          success: false,
          debug: { commentId, actualUserId, voteTypeInt, insertData: { comment_id: commentId, user_id: actualUserId, vote_type: voteTypeInt } }
        }, { status: 500 });
      }
    }

    // Get updated vote counts
    const { data: votes, error: fetchError } = await supabase
      .from('comment_votes')
      .select('vote_type, user_id')
      .eq('comment_id', commentId);

    if (fetchError) {
      console.error('Error fetching updated votes:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch updated votes', details: fetchError }, { status: 500 });
    }


    // Calculate totals
    let upvotes = 0;
    let downvotes = 0;
    let userVote = null;
    
    votes?.forEach(vote => {
      if (vote.vote_type === 1) upvotes++;
      else if (vote.vote_type === -1) downvotes++;
      
      // Check if this is the current user's vote
      if (vote.user_id === actualUserId) {
        userVote = vote.vote_type;
      }
    });

    const response = { 
      success: true, 
      message: 'Vote recorded successfully.',
      commentId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote,
      debug: {
        votesCount: votes?.length || 0,
        votes: votes,
        actualUserId,
        voteTypeInt
      }
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error processing comment vote:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

