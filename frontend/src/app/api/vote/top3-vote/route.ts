import { NextResponse } from 'next/server';

// In-memory storage for top3 votes (in production, this would be a database)
const top3Votes: Record<string, number> = {};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { articleId, vote } = body;
    
    // Record vote for top3 article
    if (!top3Votes[articleId]) {
      top3Votes[articleId] = 0;
    }
    top3Votes[articleId]++;
    
    return NextResponse.json({
      success: true,
      message: 'Vote recorded successfully',
      data: {
        articleId,
        vote,
        timestamp: new Date(),
        totalVotes: top3Votes[articleId]
      }
    });
  } catch (error) {
    console.error('Error in top3 vote API:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to record vote' 
    }, { status: 500 });
  }
}

