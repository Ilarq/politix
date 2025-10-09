import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth } from '@clerk/nextjs';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

// Generate a deterministic UUID from a string (same as article voting)
function generateDeterministicUUID(input: string): string {
  // Use crypto.createHash for better UUID generation
  const hash = crypto.createHash('md5').update(input).digest('hex');
  
  // Format as proper UUID: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
}

// Get user ID from Clerk or request body
async function getUserIdFromRequest(request: NextRequest, body: any): Promise<string> {
  try {
    // Try to get userId from Clerk first
    const { userId: clerkUserId } = auth();
    if (clerkUserId) {
      console.log('Using Clerk userId:', clerkUserId);
      return clerkUserId;
    }
  } catch (error) {
    console.log('Clerk auth failed, using body userId');
    // Clerk auth failed, continue with body userId
  }

  // Fall back to userId from request body
  const bodyUserId = body.userId;
  if (bodyUserId && bodyUserId !== 'signed-in-user') {
    console.log('Using body userId:', bodyUserId);
    return bodyUserId;
  }

  // If no valid userId found, generate a fallback ID
  const fallbackId = `fallback-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
  console.log('No valid userId found, using fallback:', fallbackId);
  return fallbackId;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    const { searchParams } = new URL(request.url);
    const bodyUserId = searchParams.get('userId');

    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Get proper user ID from Clerk or request params
    let userId = null;
    try {
      const { userId: clerkUserId } = auth();
      if (clerkUserId) {
        userId = clerkUserId;
      } else if (bodyUserId && bodyUserId !== 'signed-in-user') {
        userId = bodyUserId;
      }
    } catch (error) {
      // Clerk auth failed, use body userId if valid
      if (bodyUserId && bodyUserId !== 'signed-in-user') {
        userId = bodyUserId;
      }
    }

    // Convert comment ID to UUID for Supabase compatibility
    const commentUuid = generateDeterministicUUID(commentId);

    // Get vote counts from Supabase using the existing votes table
    const { data: votes, error } = await supabase
      .from('votes')
      .select('vote_type, user_id')
      .eq('article_id', commentUuid);

    if (error) {
      console.error('Error fetching comment votes:', error);
      return NextResponse.json({ error: 'Failed to fetch votes' }, { status: 500 });
    }

    // Calculate totals
    let upvotes = 0;
    let downvotes = 0;
    let userVote = null;
    
    votes?.forEach(vote => {
      if (vote.vote_type === 1) upvotes++;
      else if (vote.vote_type === -1) downvotes++;
      
      // Check if this is the current user's vote
      if (userId && vote.user_id === userId) {
        userVote = vote.vote_type;
      }
    });
    
    const result = {
      commentId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote, // 1 for upvote, -1 for downvote, null for no vote
      lastUpdated: new Date(),
    };

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error('Error fetching comment votes:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    const body = await request.json();
    const value = body.value; // 1 for upvote, -1 for downvote
    
    // Get proper user ID from Clerk or request body
    const userId = await getUserIdFromRequest(request, body);

    console.log('Comment vote POST:', { commentId, value, userId });

    if (!supabase) {
      console.error('Supabase not configured');
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Convert comment ID to UUID for Supabase compatibility
    const commentUuid = generateDeterministicUUID(commentId);
    console.log('Generated UUID:', commentUuid);

    // First, ensure the article exists in the articles table
    const { error: articleError } = await supabase
      .from('articles')
      .upsert({
        id: commentUuid,
        title: `Comment Article ${commentId}`,
        content: `Article for comment ${commentId}`,
        source: 'Politix Platform',
        published_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      });

    if (articleError) {
      console.error('Article upsert error:', articleError);
      return NextResponse.json({ 
        error: 'Failed to create article', 
        details: articleError,
        success: false,
        debug: {
          commentUuid,
          articleData: {
            id: commentUuid,
            title: `Comment Article ${commentId}`,
            content: `Article for comment ${commentId}`,
            source: 'Politix Platform',
            published_at: new Date().toISOString(),
            created_at: new Date().toISOString()
          }
        }
      }, { status: 500 });
    }
    console.log('Article upsert successful');

    // Determine vote type
    const voteType = value === 1 ? 1 : -1;

    // Simple approach: delete existing vote and insert new one
    // This ensures we don't have duplicate votes and handles all cases
    
    // First, delete any existing vote for this user and comment
    const { error: deleteError } = await supabase
      .from('votes')
      .delete()
      .eq('article_id', commentUuid)
      .eq('user_id', userId);
    
    if (deleteError) {
      console.error('Delete existing vote error:', deleteError);
      // Continue anyway - might not exist
    }
    
    // Now insert the new vote
    const { data: insertData, error: insertError } = await supabase
      .from('votes')
      .insert({
        article_id: commentUuid,
        user_id: userId,
        vote_type: voteType
      })
      .select();
    
    if (insertError) {
      console.error('Insert vote error:', insertError);
      return NextResponse.json({ 
        error: 'Failed to record vote', 
        details: insertError,
        success: false,
        debug: {
          commentUuid,
          userId,
          voteType,
          insertData: {
            article_id: commentUuid,
            user_id: userId,
            vote_type: voteType
          }
        }
      }, { status: 500 });
    }
    
    console.log('Vote inserted successfully:', insertData);

        // Get updated vote counts
        const { data: votes, error: fetchError } = await supabase
          .from('votes')
          .select('vote_type, user_id')
          .eq('article_id', commentUuid);

    if (fetchError) {
      console.error('Error fetching updated votes:', fetchError);
      return NextResponse.json({ 
        error: 'Failed to fetch updated votes', 
        details: fetchError,
        debug: {
          commentUuid,
          userId
        }
      }, { status: 500 });
    }

    console.log('Votes fetched successfully:', votes);

    // Calculate totals
    let upvotes = 0;
    let downvotes = 0;
    let userVote = null;
    
    votes?.forEach(vote => {
      if (vote.vote_type === 1) upvotes++;
      else if (vote.vote_type === -1) downvotes++;
      
      // Check if this is the current user's vote
      if (vote.user_id === userId) {
        userVote = vote.vote_type;
      }
    });

    const response = { 
      success: true, 
      message: 'Vote recorded successfully.',
      commentId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote,
      debug: {
        commentUuid,
        votesCount: votes?.length || 0,
        votes: votes
      }
    };

    console.log('Final response:', response);
    return NextResponse.json(response);
  } catch (error) {
    console.error('Error processing comment vote:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

