import { NextRequest, NextResponse } from 'next/server';

// In-memory storage for answer votes
let answerVotes: Record<string, { upvotes: number; downvotes: number; userVotes: Record<string, number> }> = {};

export async function POST(
  request: NextRequest,
  { params }: { params: { answerId: string } }
) {
  try {
    const { answerId } = params;
    const body = await request.json();
    const { value, userId } = body; // 1 for upvote, -1 for downvote

    console.log('User answer vote POST:', { answerId, value, userId });

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    // Initialize vote storage for this answer if not exists
    if (!answerVotes[answerId]) {
      answerVotes[answerId] = {
        upvotes: 0,
        downvotes: 0,
        userVotes: {}
      };
    }

    const voteData = answerVotes[answerId];
    const existingUserVote = voteData.userVotes[userId];

    let newVoteType = value;
    let message = '';

    if (existingUserVote !== undefined) {
      // User has voted before
      if (existingUserVote === value) {
        // Same vote, so remove it (toggle off)
        delete voteData.userVotes[userId];
        newVoteType = 0; // No vote
        message = 'Vote removed successfully.';
      } else {
        // Different vote, so update it
        voteData.userVotes[userId] = value;
        message = 'Vote updated successfully.';
      }
    } else {
      // No existing vote, add new one
      voteData.userVotes[userId] = value;
      message = 'Vote recorded successfully.';
    }

    // Recalculate totals
    let upvotes = 0;
    let downvotes = 0;
    
    Object.values(voteData.userVotes).forEach(vote => {
      if (vote === 1) upvotes++;
      else if (vote === -1) downvotes++;
    });

    // Update the vote data
    voteData.upvotes = upvotes;
    voteData.downvotes = downvotes;

    const response = {
      success: true,
      message,
      answerId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote: newVoteType,
      debug: {
        userId,
        voteType: value,
        totalUsers: Object.keys(voteData.userVotes).length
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
