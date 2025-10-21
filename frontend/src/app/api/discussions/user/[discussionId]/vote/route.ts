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

    let newUpvotes = discussion.upvotes;
    let newDownvotes = discussion.downvotes;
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

        // Adjust vote counts
        if (voteType === 'upvote') {
          newUpvotes = Math.max(0, discussion.upvotes - 1);
        } else {
          newDownvotes = Math.max(0, discussion.downvotes - 1);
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

        // Adjust vote counts
        if (voteType === 'upvote') {
          newUpvotes = discussion.upvotes + 1;
          newDownvotes = Math.max(0, discussion.downvotes - 1);
        } else {
          newDownvotes = discussion.downvotes + 1;
          newUpvotes = Math.max(0, discussion.upvotes - 1);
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

      // Adjust vote counts
      if (voteType === 'upvote') {
        newUpvotes = discussion.upvotes + 1;
      } else {
        newDownvotes = discussion.downvotes + 1;
      }
      message = 'Vote recorded successfully.';
    }

    // Update the discussion with new vote counts
    // For now, we'll just update the vote counts without the votes JSON field
    // since the votes column doesn't exist yet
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
    console.error('Error in user discussion vote POST:', error);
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
      upvotes: discussion.upvotes,
      downvotes: discussion.downvotes,
      userVote
    });

  } catch (error) {
    console.error('Error in user discussion vote GET:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}