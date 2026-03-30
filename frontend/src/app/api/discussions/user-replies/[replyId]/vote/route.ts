import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { xpUpvoteDelta, isClerkUserId } from '@/lib/server-xp';

// Route segment config - required for Next.js App Router
export const dynamic = 'force-dynamic';
export const dynamicParams = true;
export const runtime = 'nodejs';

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
      return NextResponse.json({ error: 'Reply not found' }, { status: 404 });
    }

    // Get actual vote counts from the votes table
    const { data: allVotes, error: votesFetchError } = await supabase
      .from('user_discussion_reply_votes')
      .select('vote_type')
      .eq('reply_id', replyId);

    const actualUpvotes = allVotes?.filter(v => v.vote_type === 'upvote').length || 0;
    const actualDownvotes = allVotes?.filter(v => v.vote_type === 'downvote').length || 0;

    // Calculate fake votes (the seed votes we added)
    const fakeUpvotes = reply.upvotes - actualUpvotes;
    const fakeDownvotes = reply.downvotes - actualDownvotes;

    // Check if user has already voted on this reply
    const { data: existingVote, error: voteCheckError } = await supabase
      .from('user_discussion_reply_votes')
      .select('*')
      .eq('reply_id', replyId)
      .eq('user_id', userId)
      .single();

    if (voteCheckError && voteCheckError.code !== 'PGRST116') {
      return NextResponse.json({ error: 'Failed to check existing vote' }, { status: 500 });
    }

    // CRITICAL: ALWAYS delete ALL existing votes for this user/reply first
    // This ensures only ONE vote exists per user per reply
    const { error: deleteAllError } = await supabase
      .from('user_discussion_reply_votes')
      .delete()
      .eq('reply_id', replyId)
      .eq('user_id', userId);

    if (deleteAllError) {
      return NextResponse.json({ error: 'Failed to remove existing votes' }, { status: 500 });
    }

    let message = '';

    // Check if user was toggling off their vote (same vote type)
    if (existingVote && existingVote.vote_type === voteType) {
      // Vote was removed, user toggled off
      message = 'Vote removed successfully.';
    } else {
      // Insert the new vote (only one will exist now)
      const { error: insertError } = await supabase
        .from('user_discussion_reply_votes')
        .insert({ 
          reply_id: replyId, 
          user_id: userId, 
          vote_type: voteType
        });

      if (insertError) {
        // If insert fails due to duplicate (race condition)
        if (insertError.code === '23505' || insertError.message?.includes('duplicate') || insertError.message?.includes('unique')) {
          // Try to update it instead
          const { error: updateError } = await supabase
            .from('user_discussion_reply_votes')
            .update({ vote_type: voteType })
            .eq('reply_id', replyId)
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
    }

    // Recalculate vote counts from the votes table
    // CRITICAL: Count unique users only (prevent counting duplicates)
    const { data: updatedVotes, error: updatedVotesError } = await supabase
      .from('user_discussion_reply_votes')
      .select('vote_type, user_id')
      .eq('reply_id', replyId);

    if (updatedVotesError) {
      return NextResponse.json({ error: 'Failed to recalculate vote counts' }, { status: 500 });
    }

    // Count unique users who voted (prevent counting duplicates if they somehow exist)
    const userVoteMap = new Map<string, string>();
    if (updatedVotes) {
      for (const vote of updatedVotes) {
        // Only keep the most recent vote per user (if somehow duplicates exist)
        const userId = vote.user_id;
        if (!userVoteMap.has(userId)) {
          userVoteMap.set(userId, vote.vote_type);
        }
      }
    }

    // Count upvotes and downvotes from unique users only
    const newActualUpvotes = Array.from(userVoteMap.values()).filter(v => v === 'upvote').length;
    const newActualDownvotes = Array.from(userVoteMap.values()).filter(v => v === 'downvote').length;

    // Total = fake votes (seed) + actual votes
    const newUpvotes = fakeUpvotes + newActualUpvotes;
    const newDownvotes = fakeDownvotes + newActualDownvotes;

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
      return NextResponse.json({ error: 'Failed to update reply vote counts' }, { status: 500 });
    }

    const previousValue = existingVote
      ? existingVote.vote_type === 'upvote'
        ? 1
        : -1
      : null;
    const toggledOff = !!(existingVote && existingVote.vote_type === voteType);
    const newValue = toggledOff ? 0 : voteType === 'upvote' ? 1 : -1;
    const authorId = reply.user_id;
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
      message,
      reply: updatedReply,
      upvotes: newUpvotes,
      downvotes: newDownvotes
    });

  } catch (error) {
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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
