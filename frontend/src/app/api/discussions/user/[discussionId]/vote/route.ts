import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;
    const body = await request.json();
    const { voteType, userId } = body; // 'upvote' or 'downvote'
    
    if (!voteType || !['upvote', 'downvote'].includes(voteType)) {
      return NextResponse.json({ 
        error: 'Invalid vote type. Must be "upvote" or "downvote"' 
      }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    // Get current discussion
    const { data: discussion, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .single();

    if (fetchError || !discussion) {
      return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
    }

    // Get actual vote counts from the votes table
    const { data: allVotes, error: votesFetchError } = await supabase
      .from('discussion_votes')
      .select('vote_value')
      .eq('discussion_id', discussionId);

    const actualUpvotes = allVotes?.filter(v => v.vote_value === 1).length || 0;
    const actualDownvotes = allVotes?.filter(v => v.vote_value === -1).length || 0;
    

    // Check if user has already voted on this discussion
    const { data: existingVote, error: voteCheckError } = await supabase
      .from('discussion_votes')
      .select('*')
      .eq('discussion_id', discussionId)
      .eq('user_id', userId)
      .single();

    if (voteCheckError && voteCheckError.code !== 'PGRST116') {
      return NextResponse.json({ error: 'Failed to check existing vote' }, { status: 500 });
    }

    let message = '';
    let userVote = voteType;

    // Convert vote type to vote value
    const voteValue = voteType === 'upvote' ? 1 : -1;

    if (existingVote) {
      // User has voted before
      if (existingVote.vote_value === voteValue) {
        // Same vote, so remove it (toggle off)
        const { error: deleteError } = await supabase
          .from('discussion_votes')
          .delete()
          .eq('discussion_id', discussionId)
          .eq('user_id', userId);

        if (deleteError) {
          return NextResponse.json({ error: 'Failed to remove vote' }, { status: 500 });
        }
        message = 'Vote removed successfully.';
        userVote = null;
      } else {
        // Different vote, so update it
        const { error: updateError } = await supabase
          .from('discussion_votes')
          .update({ vote_value: voteValue })
          .eq('discussion_id', discussionId)
          .eq('user_id', userId);

        if (updateError) {
          return NextResponse.json({ error: 'Failed to update vote' }, { status: 500 });
        }
        message = 'Vote updated successfully.';
      }
    } else {
      // No existing vote, insert new one
      const { error: insertError } = await supabase
        .from('discussion_votes')
        .insert({ 
          discussion_id: discussionId, 
          user_id: userId, 
          vote_value: voteValue
        });
      
      if (insertError) {
        return NextResponse.json({ 
          error: 'Failed to record vote', 
          details: insertError 
        }, { status: 500 });
      }
      message = 'Vote recorded successfully.';
    }

    // Recalculate vote counts: use actual user votes only (no seeded votes)
    const { data: updatedVotes, error: updatedVotesError } = await supabase
      .from('discussion_votes')
      .select('vote_value')
      .eq('discussion_id', discussionId);

    const newActualUpvotes = updatedVotes?.filter(v => v.vote_value === 1).length || 0;
    const newActualDownvotes = updatedVotes?.filter(v => v.vote_value === -1).length || 0;

    // Use only actual user votes (no seeded votes)
    const newUpvotes = newActualUpvotes;
    const newDownvotes = newActualDownvotes;

    // Update the discussion with new vote counts
    const { data: updatedDiscussion, error: updateDiscussionError } = await supabase
      .from('user_discussions')
      .update({
        upvotes: newUpvotes,
        downvotes: newDownvotes
      })
      .eq('id', discussionId)
      .select()
      .single();

    if (updateDiscussionError) {
      return NextResponse.json({ error: 'Failed to update discussion vote counts' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message,
      discussion: updatedDiscussion,
      upvotes: newUpvotes,
      downvotes: newDownvotes,
      userVote
    });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    // Get discussion with current vote counts
    const { data: discussion, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .single();

    if (fetchError || !discussion) {
      return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
    }

    // Recompute totals: seeded votes (stored) + actual user votes
    let mergedUpvotes = discussion.upvotes || 0;
    let mergedDownvotes = discussion.downvotes || 0;
    
    try {
      // Get actual user votes from discussion_votes table
      const { data: voteRows, error: votesErr } = await supabase
        .from('discussion_votes')
        .select('vote_value')
        .eq('discussion_id', discussionId);
      
      const storedUp = discussion.upvotes || 0;
      const storedDown = discussion.downvotes || 0;
      
      // Count actual user votes (if any)
      const actualUp = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === 1).length : 0;
      const actualDown = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === -1).length : 0;
      
      // REMOVED: Automatic vote seeding - discussions now use actual user votes only
      mergedUpvotes = actualUp;
      mergedDownvotes = actualDown;
      
      // Update discussion with actual vote counts (no seeded votes)
      if (mergedUpvotes !== storedUp || mergedDownvotes !== storedDown) {
        await supabase
          .from('user_discussions')
          .update({ upvotes: mergedUpvotes, downvotes: mergedDownvotes })
          .eq('id', discussionId);
      }
    } catch (mergeErr) {
      // If error occurs, use stored values or 0
      mergedUpvotes = discussion.upvotes || 0;
      mergedDownvotes = discussion.downvotes || 0;
    }

    // Check if user has voted on this discussion
    let userVote = null;
    if (userId) {
      const { data: userVoteData, error: voteError } = await supabase
        .from('discussion_votes')
        .select('vote_value')
        .eq('discussion_id', discussionId)
        .eq('user_id', userId)
        .single();

      if (!voteError && userVoteData) {
        // Convert vote_value to vote type
        if (userVoteData.vote_value === 1) {
          userVote = 'upvote';
        } else if (userVoteData.vote_value === -1) {
          userVote = 'downvote';
        }
      }
    }

    return NextResponse.json({
      success: true,
      discussionId,
      upvotes: mergedUpvotes,
      downvotes: mergedDownvotes,
      userVote
    });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
