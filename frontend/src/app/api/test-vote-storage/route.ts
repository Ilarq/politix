import { NextRequest, NextResponse } from 'next/server';
import { voteStorage } from '@/lib/vote-storage';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const articleId = searchParams.get('articleId') || 'test-article';
    
    // Get current vote counts
    const votes = voteStorage.get(articleId);
    
    return NextResponse.json({
      success: true,
      articleId,
      votes
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { articleId, voteType } = body;
    
    // Use shared vote storage
    const userId = 'test-user';
    const updatedVotes = voteStorage.vote(articleId, userId, voteType);
    
    return NextResponse.json({
      success: true,
      articleId,
      voteType,
      updatedVotes
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
