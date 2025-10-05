import { NextRequest, NextResponse } from 'next/server';

export async function POST(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    const { voteType } = await request.json(); // 'upvote' or 'downvote'

    console.log(`Received vote for comment ${commentId}: ${voteType}`);

    // In a real application, you would update a database here.
    // For now, we'll just return a success response.

    return NextResponse.json({ 
      success: true, 
      message: 'Vote recorded successfully.',
      voteType,
      commentId
    });
  } catch (error) {
    console.error('Error processing comment vote:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

