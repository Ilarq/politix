import { NextRequest, NextResponse } from 'next/server';
import { voteStorage } from '@/lib/vote-storage';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    console.log('Received vote request:', JSON.stringify(body, null, 2));
    
    // Extract article ID and vote type from any possible format
    let articleId = null;
    let voteType = null;
    
    // Try different possible field names
    if (body.articleId) articleId = body.articleId;
    else if (body.postId) articleId = body.postId;
    else if (body.id) articleId = body.id;
    else if (body.article_id) articleId = body.article_id;
    
    if (body.voteType) voteType = body.voteType;
    else if (body.vote) voteType = body.vote;
    else if (body.type) voteType = body.type;
    else if (body.action) voteType = body.action;
    else if (body.value !== undefined) {
      // Handle numeric values from useVote hook
      voteType = body.value === 1 ? 'upvote' : body.value === -1 ? 'downvote' : null;
    }
    
    // If we found the fields, process the vote
    if (articleId && voteType) {
      // Normalize vote type
      const normalizedVoteType = voteType === 'up' || voteType === 'like' ? 'upvote' : 
                                 voteType === 'down' || voteType === 'dislike' ? 'downvote' : 
                                 voteType;

      if (normalizedVoteType !== 'upvote' && normalizedVoteType !== 'downvote') {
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

      // Use shared vote storage
      const updatedVotes = await voteStorage.vote(articleId, userId, normalizedVoteType);

      return NextResponse.json({
        success: true,
        upvotes: updatedVotes.upvotes,
        downvotes: updatedVotes.downvotes,
        totalVotes: updatedVotes.upvotes + updatedVotes.downvotes
      });
    }
    
    // If we didn't find the expected fields, return error
    return NextResponse.json({
      success: false,
      error: 'Article ID and vote type are required',
      receivedData: body
    }, { status: 400 });
  } catch (error) {
    console.error('Error processing vote:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const postId = searchParams.get('postId') || searchParams.get('articleId') || searchParams.get('id');
    
    if (!postId) {
      return NextResponse.json({ 
        error: 'Post ID is required' 
      }, { status: 400 });
    }

    // Get vote counts from shared storage
    const articleVotes = await voteStorage.get(postId);
    
    return NextResponse.json({
      success: true,
      upvotes: articleVotes.upvotes,
      downvotes: articleVotes.downvotes,
      totalVotes: articleVotes.upvotes + articleVotes.downvotes
    });
  } catch (error) {
    console.error('Error fetching votes:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
