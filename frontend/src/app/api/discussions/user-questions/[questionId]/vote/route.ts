import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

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
    const { value } = body; // 1 for upvote, -1 for downvote

    console.log('User question vote POST:', { questionId, value });

    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Got Clerk userId for question vote:', userId);
    } catch (authError) {
      console.log('Clerk auth not available for question vote');
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
      console.log('Using user ID from request:', userId);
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
      console.error('Question not found:', questionError);
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    // Check for existing vote by this user for this question
    const { data: existingVote, error: existingVoteError } = await supabase
      .from('article_votes')
      .select('id, vote_value')
      .eq('article_id', questionId)
      .eq('user_id', userId)
      .single();

    console.log('Existing vote check for question:', { existingVote, existingVoteError });

    if (existingVoteError && existingVoteError.code !== 'PGRST116') {
      console.error('Existing vote check error:', existingVoteError);
      return NextResponse.json({ 
        error: 'Failed to check existing vote', 
        details: existingVoteError 
      }, { status: 500 });
    }

    let newVoteType = value;
    let message = '';

    if (existingVote) {
      // User has voted before
      if (existingVote.vote_value === value) {
        // Same vote, so remove it (toggle off)
        const { error: deleteError } = await supabase
          .from('article_votes')
          .delete()
          .eq('id', existingVote.id);
        
        if (deleteError) {
          console.error('Delete vote error:', deleteError);
          return NextResponse.json({ 
            error: 'Failed to remove vote', 
            details: deleteError 
          }, { status: 500 });
        }
        newVoteType = 0; // No vote
        message = 'Vote removed successfully.';
      } else {
        // Different vote, so update it
        const { error: updateError } = await supabase
          .from('article_votes')
          .update({ vote_value: value, updated_at: new Date().toISOString() })
          .eq('id', existingVote.id);
        
        if (updateError) {
          console.error('Update vote error:', updateError);
          return NextResponse.json({ 
            error: 'Failed to update vote', 
            details: updateError 
          }, { status: 500 });
        }
        message = 'Vote updated successfully.';
      }
    } else {
      // No existing vote, insert new one
      const { error: insertError } = await supabase
        .from('article_votes')
        .insert({ 
          article_id: questionId, 
          user_id: userId, 
          vote_value: value
        });
      
      if (insertError) {
        console.error('Insert vote error:', insertError);
        return NextResponse.json({ 
          error: 'Failed to record vote', 
          details: insertError 
        }, { status: 500 });
      }
      message = 'Vote recorded successfully.';
    }

    // Recalculate total votes for the question
    const { data: votes, error: fetchError } = await supabase
      .from('article_votes')
      .select('vote_value, user_id')
      .eq('article_id', questionId);

    if (fetchError) {
      console.error('Error fetching updated votes:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch updated votes' }, { status: 500 });
    }

    console.log('Votes fetched successfully for question:', votes);

    let upvotes = 0;
    let downvotes = 0;
    let userVote = newVoteType;

    votes?.forEach(vote => {
      if (vote.vote_value === 1) upvotes++;
      else if (vote.vote_value === -1) downvotes++;
    });

    // Update the user_discussions table with the new vote counts
    const { error: updateCountsError } = await supabase
      .from('user_discussions')
      .update({
        upvotes: upvotes,
        downvotes: downvotes
      })
      .eq('id', questionId);

    if (updateCountsError) {
      console.error('Error updating vote counts in user_discussions:', updateCountsError);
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

    console.log('Final response for question vote:', response);
    return NextResponse.json(response);
  } catch (error) {
    console.error('Error processing question vote:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : String(error) 
    }, { status: 500 });
  }
}
