import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(
  request: NextRequest,
  { params }: { params: { replyId: string } }
) {
  try {
    const { replyId } = params;
    const body = await request.json();
    const { voteType, userId } = body; // 'upvote' or 'downvote'
    
    console.log('User reply vote POST:', { replyId, voteType, userId });

    if (!voteType || !['upvote', 'downvote'].includes(voteType)) {
      return NextResponse.json({ 
        error: 'Invalid vote type. Must be "upvote" or "downvote"' 
      }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    // Get current reply
    const { data: reply, error: fetchError } = await supabase
      .from('user_discussion_replies')
      .select('*')
      .eq('id', replyId)
      .single();

    if (fetchError || !reply) {
      console.error('Error fetching reply:', fetchError);
      return NextResponse.json({ error: 'Reply not found' }, { status: 404 });
    }

    // Check if user has already voted on this reply
    const { data: existingVote, error: voteCheckError } = await supabase
      .from('user_discussion_reply_votes')
      .select('*')
      .eq('reply_id', replyId)
      .eq('user_id', userId)
      .single();

    let newUpvotes = reply.upvotes;
    let newDownvotes = reply.downvotes;
    let message = '';

    if (voteCheckError && voteCheckError.code !== 'PGRST116') {
      // PGRST116 means no rows found, which is expected for new votes
      console.error('Error checking existing vote:', voteCheckError);
      return NextResponse.json({ error: 'Failed to check existing vote' }, { status: 500 });
    }

    if (existingVote) {
      // User has voted before
      if (existingVote.vote_type === voteType) {
        // Same vote, so remove it (toggle off)
        const { error: deleteError } = await supabase
          .from('user_discussion_reply_votes')
          .delete()
          .eq('reply_id', replyId)
          .eq('user_id', userId);

        if (deleteError) {
          console.error('Error deleting vote:', deleteError);
          return NextResponse.json({ error: 'Failed to remove vote' }, { status: 500 });
        }

        // Adjust vote counts
        if (voteType === 'upvote') {
          newUpvotes = Math.max(0, reply.upvotes - 1);
        } else {
          newDownvotes = Math.max(0, reply.downvotes - 1);
        }
        message = 'Vote removed successfully.';
      } else {
        // Different vote, so update it
        const { error: updateError } = await supabase
          .from('user_discussion_reply_votes')
          .update({ vote_type: voteType })
          .eq('reply_id', replyId)
          .eq('user_id', userId);

        if (updateError) {
          console.error('Error updating vote:', updateError);
          return NextResponse.json({ error: 'Failed to update vote' }, { status: 500 });
        }

        // Adjust vote counts
        if (voteType === 'upvote') {
          newUpvotes = reply.upvotes + 1;
          newDownvotes = Math.max(0, reply.downvotes - 1);
        } else {
          newDownvotes = reply.downvotes + 1;
          newUpvotes = Math.max(0, reply.upvotes - 1);
        }
        message = 'Vote updated successfully.';
      }
    } else {
      // No existing vote, insert new one
      const { error: insertError } = await supabase
        .from('user_discussion_reply_votes')
        .insert({ 
          reply_id: replyId, 
          user_id: userId, 
          vote_type: voteType
        });
      
      if (insertError) {
        console.error('Insert vote error:', insertError);
        return NextResponse.json({ 
          error: 'Failed to record vote', 
          details: insertError 
        }, { status: 500 });
      }

      // Adjust vote counts
      if (voteType === 'upvote') {
        newUpvotes = reply.upvotes + 1;
      } else {
        newDownvotes = reply.downvotes + 1;
      }
      message = 'Vote recorded successfully.';
    }

    // Update the reply with new vote counts
    const { data: updatedReply, error: updateReplyError } = await supabase
      .from('user_discussion_replies')
      .update({
        upvotes: newUpvotes,
        downvotes: newDownvotes
      })
      .eq('id', replyId)
      .select()
      .single();

    if (updateReplyError) {
      console.error('Error updating reply vote counts:', updateReplyError);
      return NextResponse.json({ error: 'Failed to update reply vote counts' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message,
      reply: updatedReply,
      upvotes: newUpvotes,
      downvotes: newDownvotes
    });

  } catch (error) {
    console.error('Error in user reply vote POST:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { replyId: string } }
) {
  try {
    const { replyId } = params;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    // Get reply with current vote counts
    const { data: reply, error: fetchError } = await supabase
      .from('user_discussion_replies')
      .select('*')
      .eq('id', replyId)
      .single();

    if (fetchError || !reply) {
      return NextResponse.json({ error: 'Reply not found' }, { status: 404 });
    }

    let userVote = null;
    if (userId) {
      // Check if user has voted on this reply
      const { data: userVoteData, error: voteError } = await supabase
        .from('user_discussion_reply_votes')
        .select('vote_type')
        .eq('reply_id', replyId)
        .eq('user_id', userId)
        .single();

      if (!voteError && userVoteData) {
        userVote = userVoteData.vote_type;
      }
    }

    return NextResponse.json({
      success: true,
      replyId,
      upvotes: reply.upvotes,
      downvotes: reply.downvotes,
      userVote
    });

  } catch (error) {
    console.error('Error in user reply vote GET:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
