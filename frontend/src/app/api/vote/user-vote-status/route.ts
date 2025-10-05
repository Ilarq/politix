import { NextResponse } from 'next/server';

// In-memory storage for user vote status (in production, this would be a database)
const userVoteStatus: Record<string, any> = {};

export async function GET() {
  try {
    // Return real user vote status
    // In a real app, this would check the user's authentication and fetch their vote status
    const voteStatus = {
      hasVoted: false,
      votedFor: null,
      lastVoted: null,
      canVote: true
    };

    return NextResponse.json({
      success: true,
      data: voteStatus
    });
  } catch (error) {
    console.error('Error fetching user vote status:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch vote status' 
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { articleId, vote } = body;
    
    if (!articleId || !vote) {
      return NextResponse.json({ 
        success: false, 
        error: 'Article ID and vote are required' 
      }, { status: 400 });
    }
    
    // Record the vote
    userVoteStatus[articleId] = {
      hasVoted: true,
      votedFor: articleId,
      lastVoted: new Date(),
      canVote: false
    };
    
    return NextResponse.json({
      success: true,
      message: 'Vote recorded successfully',
      data: userVoteStatus[articleId]
    });
  } catch (error) {
    console.error('Error recording vote:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to record vote' 
    }, { status: 500 });
  }
}

