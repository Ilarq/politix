import { NextRequest, NextResponse } from 'next/server';
import { voteStorage } from '@/lib/vote-storage';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

export async function GET(
  request: NextRequest,
  { params }: { params: { articleId: string } }
) {
  try {
    const { articleId } = params;
    
    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach');
    }
    
    // If no authenticated user ID, get from URL params (for anonymous users)
    if (!userId) {
      const { searchParams } = new URL(request.url);
      userId = searchParams.get('userId') || 'temp-anonymous-' + Date.now();
      console.log('Using user ID from URL params:', userId);
    }
    
    // Get vote counts from shared storage
    const articleVotes = await voteStorage.get(articleId);
    
    // Get user's specific vote
    const userVote = articleVotes.userVotes[userId] || null;
    
    const voteCounts = {
      upvotes: articleVotes.upvotes,
      downvotes: articleVotes.downvotes,
      totalVotes: articleVotes.upvotes + articleVotes.downvotes,
      userVote: userVote, // null, 'upvote', or 'downvote'
      lastUpdated: new Date(),
      votePercentage: articleVotes.upvotes + articleVotes.downvotes > 0 
        ? Math.round((articleVotes.upvotes / (articleVotes.upvotes + articleVotes.downvotes)) * 100) 
        : 0
    };
    
    return NextResponse.json({ success: true, ...voteCounts });
  } catch (error) {
    console.error('Error fetching vote counts for article:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { articleId: string } }
) {
  try {
    const { articleId } = params;
    const body = await request.json();
    const voteType = body.voteType || body.vote || body.value === 1 ? 'upvote' : body.value === -1 ? 'downvote' : null;
    
    if (!voteType) {
      return NextResponse.json({ error: 'Invalid vote type' }, { status: 400 });
    }
    
    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach');
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
      console.log('Using user ID from request:', userId);
    }
    
    console.log(`Received vote for article ${articleId}: ${voteType}`);
    
    // Use shared vote storage with actual user ID
    const updatedVotes = await voteStorage.vote(articleId, userId, voteType);
    
    const voteCounts = {
      upvotes: updatedVotes.upvotes,
      downvotes: updatedVotes.downvotes,
      totalVotes: updatedVotes.upvotes + updatedVotes.downvotes,
      userVote: voteType,
      lastUpdated: new Date(),
      votePercentage: updatedVotes.upvotes + updatedVotes.downvotes > 0 
        ? Math.round((updatedVotes.upvotes / (updatedVotes.upvotes + updatedVotes.downvotes)) * 100) 
        : 0
    };
    
    return NextResponse.json({ success: true, ...voteCounts });
  } catch (error) {
    console.error('Error processing article vote:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}