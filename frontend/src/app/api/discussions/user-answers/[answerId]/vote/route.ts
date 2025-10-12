import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(
  request: NextRequest,
  { params }: { params: { answerId: string } }
) {
  try {
    const { answerId } = params;
    const body = await request.json();
    const { value } = body; // 1 for upvote, -1 for downvote

    console.log('User answer vote POST:', { answerId, value });

    // Get user ID from Clerk authentication
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Got Clerk userId for answer vote:', userId);
    } catch (authError) {
      console.log('Clerk auth not available for answer vote');
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User authentication required' }, { status: 401 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Check if the answer exists (it's stored as a comment with parent_id)
    const { data: answer, error: answerError } = await supabase
      .from('comments')
      .select('*')
      .eq('id', answerId)
      .single();

    if (answerError || !answer) {
      console.error('Answer not found:', answerError);
      return NextResponse.json({ error: 'Answer not found' }, { status: 404 });
    }

    // Check for existing vote by this user for this answer
    const { data: existingVote, error: existingVoteError } = await supabase
      .from('votes')
      .select('id, vote_type')
      .eq('article_id', answerId)
      .eq('user_id', userId)
      .single();

    console.log('Existing vote check for answer:', { existingVote, existingVoteError });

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
      if (existingVote.vote_type === value) {
        // Same vote, so remove it (toggle off)
        const { error: deleteError } = await supabase
          .from('votes')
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
          .from('votes')
          .update({ vote_type: value, created_at: new Date().toISOString() })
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
        .from('votes')
        .insert({ 
          article_id: answerId, 
          user_id: userId, 
          vote_type: value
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

    // Recalculate total votes for the answer
    const { data: votes, error: fetchError } = await supabase
      .from('votes')
      .select('vote_type, user_id')
      .eq('article_id', answerId);

    if (fetchError) {
      console.error('Error fetching updated votes:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch updated votes' }, { status: 500 });
    }

    console.log('Votes fetched successfully for answer:', votes);

    let upvotes = 0;
    let downvotes = 0;
    let userVote = newVoteType;

    votes?.forEach(vote => {
      if (vote.vote_type === 1) upvotes++;
      else if (vote.vote_type === -1) downvotes++;
    });

    // Update the comments table with the new vote counts (answers are stored as comments)
    const { error: updateCountsError } = await supabase
      .from('comments')
      .update({
        upvotes: upvotes,
        downvotes: downvotes
      })
      .eq('id', answerId);

    if (updateCountsError) {
      console.error('Error updating vote counts in comments:', updateCountsError);
      // Don't fail the request, just log the error
    }

    const response = {
      success: true,
      message,
      answerId,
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

    console.log('Final response for answer vote:', response);
    return NextResponse.json(response);
  } catch (error) {
    console.error('Error processing answer vote:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : String(error) 
    }, { status: 500 });
  }
}
