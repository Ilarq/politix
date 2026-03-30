import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';
import { xpUpvoteDelta, isClerkUserId } from '@/lib/server-xp';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(
  request: NextRequest,
  { params }: { params: { questionId: string } }
) {
  try {
    const { questionId } = params;
    const body = await request.json();
    
    // Handle different vote type formats
    let value = null;
    if (body.voteType === 'upvote') {
      value = 1;
    } else if (body.voteType === 'downvote') {
      value = -1;
    } else if (body.vote === 'upvote') {
      value = 1;
    } else if (body.vote === 'downvote') {
      value = -1;
    } else if (body.value === 1) {
      value = 1;
    } else if (body.value === -1) {
      value = -1;
    }
    
    if (value === null) {
      return NextResponse.json({ error: 'Invalid vote type' }, { status: 400 });
    }


    // Get user ID from Clerk authentication FIRST
    // CRITICAL: Never use request body userId if user is authenticated
    // This ensures votes are unique per account, not per device
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
    }
    
    // Only use request body userId if user is NOT authenticated (anonymous users only)
    // This prevents cross-account vote contamination
    if (!userId) {
      userId = getUserIdFromRequest(body);
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Check if the question exists
    const { data: question, error: questionError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', questionId)
      .single();

    if (questionError || !question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    // Check for existing vote by this user for this question
    const { data: existingVote, error: existingVoteError } = await supabase
      .from('article_votes')
      .select('id, vote_value')
      .eq('article_id', questionId)
      .eq('user_id', userId)
      .single();


    if (existingVoteError && existingVoteError.code !== 'PGRST116') {
      return NextResponse.json({ 
        error: 'Failed to check existing vote', 
        details: existingVoteError 
      }, { status: 500 });
    }

    // CRITICAL: ALWAYS delete ALL existing votes for this user/question first
    // This ensures only ONE vote exists per user per question
    const { error: deleteAllError } = await supabase
      .from('article_votes')
      .delete()
      .eq('article_id', questionId)
      .eq('user_id', userId);

    if (deleteAllError) {
      return NextResponse.json({ error: 'Failed to remove existing votes' }, { status: 500 });
    }

    let newVoteType = value;
    let message = '';

    // Check if user was toggling off their vote (same vote value)
    if (existingVote && existingVote.vote_value === value) {
      // Vote was removed, user toggled off
      newVoteType = 0; // No vote
      message = 'Vote removed successfully.';
    } else {
      // Insert the new vote (only one will exist now)
      const { error: insertError } = await supabase
        .from('article_votes')
        .insert({ 
          article_id: questionId, 
          user_id: userId, 
          vote_value: value
        });

      if (insertError) {
        // If insert fails due to duplicate (race condition)
        if (insertError.code === '23505' || insertError.message?.includes('duplicate') || insertError.message?.includes('unique')) {
          // Try to update it instead
          const { error: updateError } = await supabase
            .from('article_votes')
            .update({ vote_value: value, updated_at: new Date().toISOString() })
            .eq('article_id', questionId)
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

    // Recalculate total votes for the question
    // CRITICAL: Count unique users only (prevent counting duplicates)
    const { data: votes, error: fetchError } = await supabase
      .from('article_votes')
      .select('vote_value, user_id')
      .eq('article_id', questionId);

    if (fetchError) {
      return NextResponse.json({ error: 'Failed to fetch updated votes' }, { status: 500 });
    }

    // Count unique users who voted (prevent counting duplicates if they somehow exist)
    const userVoteMap = new Map<string, number>();
    if (votes) {
      for (const vote of votes) {
        // Only keep the most recent vote per user (if somehow duplicates exist)
        const userId = vote.user_id;
        if (!userVoteMap.has(userId)) {
          userVoteMap.set(userId, vote.vote_value);
        }
      }
    }

    // Count upvotes and downvotes from unique users only
    const upvotes = Array.from(userVoteMap.values()).filter(v => v === 1).length;
    const downvotes = Array.from(userVoteMap.values()).filter(v => v === -1).length;
    const userVote = newVoteType;

    // Update the user_discussions table with the new vote counts
    const { error: updateCountsError } = await supabase
      .from('user_discussions')
      .update({
        upvotes: upvotes,
        downvotes: downvotes
      })
      .eq('id', questionId);

    if (updateCountsError) {
      // Don't fail the request, just log the error
    }

    const response = {
      success: true,
      message,
      questionId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote,
      debug: {
        votesCount: votes?.length || 0,
        votes: votes,
        userId,
        voteType: value
      }
    };

    const authorId = question.user_id as string | null | undefined;
    const prev = existingVote?.vote_value ?? null;
    const newNum =
      existingVote && existingVote.vote_value === value ? 0 : value;
    if (isClerkUserId(authorId) && isClerkUserId(userId)) {
      await xpUpvoteDelta({
        authorId,
        voterId: userId,
        previousValue: prev,
        newValue: newNum,
      });
    }

    return NextResponse.json(response);
  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : String(error) 
    }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { questionId: string } }
) {
  try {
    const { questionId } = params;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get question to verify it exists
    const { data: question, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', questionId)
      .single();

    if (fetchError || !question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    // CRITICAL: Recalculate votes from actual votes table - don't trust database upvotes/downvotes
    // The database might have stale 0-0 values - we need to count actual votes
    const { data: votes, error: votesError } = await supabase
      .from('article_votes')
      .select('vote_value')
      .eq('article_id', questionId);

    let upvotes = 0;
    let downvotes = 0;

    if (!votesError && votes) {
      // Count actual votes from votes table - this is the source of truth
      votes.forEach(vote => {
        if (vote.vote_value === 1) upvotes++;
        else if (vote.vote_value === -1) downvotes++;
      });
    }

    // Update the database with correct counts (so future queries are accurate)
    if (upvotes !== (question.upvotes || 0) || downvotes !== (question.downvotes || 0)) {
      await supabase
        .from('user_discussions')
        .update({
          upvotes: upvotes,
          downvotes: downvotes
        })
        .eq('id', questionId);
    }

    // Check if user has voted on this question
    let userVote = null;
    if (userId) {
      const { data: userVoteData, error: voteError } = await supabase
        .from('article_votes')
        .select('vote_value')
        .eq('article_id', questionId)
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
      questionId,
      upvotes: upvotes, // Use recalculated votes, not database values
      downvotes: downvotes, // Use recalculated votes, not database values
      userVote
    });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
