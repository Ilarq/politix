import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { xpUpvoteDelta, isClerkUserId } from '@/lib/server-xp';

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
    

    // Convert vote type to vote value
    const voteValue = voteType === 'upvote' ? 1 : -1;

    // First, check if user already has a vote (atomic check)
    const { data: existingVote, error: voteCheckError } = await supabase
      .from('discussion_votes')
      .select('vote_value')
      .eq('discussion_id', discussionId)
      .eq('user_id', userId)
      .maybeSingle();

    if (voteCheckError && voteCheckError.code !== 'PGRST116') {
      return NextResponse.json({ error: 'Failed to check existing vote' }, { status: 500 });
    }

    let message = '';
    let userVote: string | null = null;

    // CRITICAL: ALWAYS delete ALL existing votes for this user/discussion first
    // This ensures only ONE vote exists per user per discussion
    // Delete ALL votes (not just one) to handle any duplicates that might exist
    const { error: deleteAllError } = await supabase
      .from('discussion_votes')
      .delete()
      .eq('discussion_id', discussionId)
      .eq('user_id', userId);

    if (deleteAllError) {
      return NextResponse.json({ error: 'Failed to remove existing votes' }, { status: 500 });
    }

    // Check if user was toggling off their vote (same vote value)
    if (existingVote && existingVote.vote_value === voteValue) {
      // Vote was removed, user toggled off
      message = 'Vote removed successfully.';
      userVote = null;
    } else {
      // Insert the new vote (only one will exist now)
      const { error: insertError } = await supabase
        .from('discussion_votes')
        .insert({ 
          discussion_id: discussionId, 
          user_id: userId, 
          vote_value: voteValue
        });

      if (insertError) {
        // If insert fails due to duplicate (race condition)
        if (insertError.code === '23505' || insertError.message?.includes('duplicate') || insertError.message?.includes('unique')) {
          // Try to update it instead
          const { error: updateError } = await supabase
            .from('discussion_votes')
            .update({ vote_value: voteValue })
            .eq('discussion_id', discussionId)
            .eq('user_id', userId);

          if (updateError) {
            return NextResponse.json({ 
              error: 'Failed to record vote due to conflict', 
              details: updateError.message 
            }, { status: 500 });
          }
        } else {
          return NextResponse.json({ 
            error: 'Failed to record vote', 
            details: insertError.message 
          }, { status: 500 });
        }
      }

      // Determine the message based on whether this was a new vote or an update
      if (existingVote) {
        message = 'Vote updated successfully.';
      } else {
        message = 'Vote recorded successfully.';
      }
      userVote = voteType;
    }

    // Recalculate vote counts: use actual user votes only (no seeded votes)
    // CRITICAL: Select user_id to ensure we only count one vote per user (prevent duplicates)
    const { data: updatedVotes, error: updatedVotesError } = await supabase
      .from('discussion_votes')
      .select('vote_value, user_id')
      .eq('discussion_id', discussionId);

    if (updatedVotesError) {
      return NextResponse.json({ error: 'Failed to recalculate vote counts' }, { status: 500 });
    }

    // Count unique users who voted (prevent counting duplicates if they somehow exist)
    const userVoteMap = new Map<string, number>();
    if (updatedVotes) {
      for (const vote of updatedVotes) {
        // Only keep the most recent vote per user (if somehow duplicates exist)
        const userId = vote.user_id;
        if (!userVoteMap.has(userId)) {
          userVoteMap.set(userId, vote.vote_value);
        }
      }
    }

    // Count upvotes and downvotes from unique users only
    const newActualUpvotes = Array.from(userVoteMap.values()).filter(v => v === 1).length;
    const newActualDownvotes = Array.from(userVoteMap.values()).filter(v => v === -1).length;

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

    const authorId = discussion.user_id as string | null | undefined;
    const prev = existingVote?.vote_value ?? null;
    const newNum =
      existingVote && existingVote.vote_value === voteValue ? 0 : voteValue;
    if (isClerkUserId(authorId) && isClerkUserId(userId)) {
      await xpUpvoteDelta({
        authorId,
        voterId: userId,
        previousValue: prev,
        newValue: newNum,
      });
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
        .maybeSingle();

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
