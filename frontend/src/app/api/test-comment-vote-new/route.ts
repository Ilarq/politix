import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { auth } from '@clerk/nextjs/server';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

// Generate a deterministic UUID from a string (same as article voting)
function generateDeterministicUUID(input: string): string {
  const hash = crypto.createHash('md5').update(input).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { commentId, value, userId: clientUserId } = body;

    console.log('NEW Comment vote POST (v3):', { commentId, value, clientUserId });

    if (!supabase) {
      console.error('Supabase not configured - v3');
      return NextResponse.json({
        error: 'Database not configured - v3'
      }, { status: 500 });
    }

    // Get the actual user ID from Clerk authentication
    let actualUserId = clientUserId; // Default to client-provided userId for anonymous users
    
    try {
      const authResult = await auth();
      if (authResult?.userId) {
        actualUserId = authResult.userId;
        console.log('Got Clerk userId:', actualUserId);
      } else if (clientUserId) {
        console.log('No Clerk userId, using client userId:', actualUserId);
      } else {
        console.log('No Clerk userId and no client userId provided');
      }
    } catch (authError) {
      console.log('Clerk auth not available, using client userId:', actualUserId);
    }

    if (!actualUserId) {
      return NextResponse.json({
        error: 'User ID is required'
      }, { status: 400 });
    }

    // Convert comment ID to UUID for Supabase compatibility
    // If commentId is already a UUID, use it directly, otherwise generate one
    const commentUuid = commentId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) 
      ? commentId 
      : generateDeterministicUUID(commentId);
    console.log('POST: Using commentUuid:', commentUuid, 'for commentId:', commentId);

    // Determine vote type
    const voteType = value === 1 ? 1 : -1;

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
        debug: { commentId, commentUuid, actualUserId, voteType }
      }, { status: 500 });
    }
    console.log('Article upsert successful');

    // First, check if user already has a vote for this comment
    const { data: existingVote, error: existingVoteError } = await supabase
      .from('votes')
      .select('id, vote_type')
      .eq('article_id', commentUuid)
      .eq('user_id', actualUserId)
      .single();

    console.log('Existing vote check:', { existingVote, existingVoteError });

    if (existingVoteError && existingVoteError.code !== 'PGRST116') {
      console.error('Existing vote check error:', existingVoteError);
      return NextResponse.json({ 
        error: 'Failed to check existing vote', 
        details: existingVoteError,
        success: false 
      }, { status: 500 });
    }

    if (existingVote) {
      console.log('Found existing vote:', existingVote);
      // User already has a vote
      if (existingVote.vote_type === voteType) {
        console.log('Same vote clicked - removing vote');
        // Same vote clicked again - remove it (toggle off)
        const { error: deleteError } = await supabase
          .from('votes')
          .delete()
          .eq('id', existingVote.id);
        
        if (deleteError) {
          console.error('Delete vote error:', deleteError);
          return NextResponse.json({ 
            error: 'Failed to remove vote', 
            details: deleteError,
            success: false 
          }, { status: 500 });
        }
        console.log('Vote deleted successfully');
      } else {
        console.log('Different vote - updating vote');
        // Different vote - update the existing vote
        const { error: updateError } = await supabase
          .from('votes')
          .update({ vote_type: voteType })
          .eq('id', existingVote.id);
        
        if (updateError) {
          console.error('Update vote error:', updateError);
          return NextResponse.json({ 
            error: 'Failed to update vote', 
            details: updateError,
            success: false 
          }, { status: 500 });
        }
        console.log('Vote updated successfully');
      }
    } else {
      console.log('No existing vote - creating new vote');
      // No existing vote - create new vote
      const { error: insertError } = await supabase
        .from('votes')
        .insert({
          article_id: commentUuid,
          user_id: actualUserId,
          vote_type: voteType
        });
      
      if (insertError) {
        console.error('Insert vote error:', insertError);
        return NextResponse.json({ 
          error: 'Failed to record vote', 
          details: insertError,
          success: false,
          debug: { commentId, commentUuid, actualUserId, voteType, insertData: { article_id: commentUuid, user_id: actualUserId, vote_type: voteType } }
        }, { status: 500 });
      }
      console.log('Vote inserted successfully');
    }

    // Get updated vote counts
    const { data: votes, error: fetchError } = await supabase
      .from('votes')
      .select('vote_type, user_id')
      .eq('article_id', commentUuid);

    if (fetchError) {
      console.error('Error fetching updated votes:', fetchError);
      return NextResponse.json({ error: 'Failed to fetch updated votes', details: fetchError }, { status: 500 });
    }

    console.log('Votes fetched successfully:', votes);
    console.log('Vote count:', votes?.length || 0);
    console.log('Votes data:', JSON.stringify(votes, null, 2));

    // Calculate totals
    let upvotes = 0;
    let downvotes = 0;
    let userVote = null;
    
    votes?.forEach(vote => {
      if (vote.vote_type === 1) upvotes++;
      else if (vote.vote_type === -1) downvotes++;
      
      // Check if this is the current user's vote
      if (vote.user_id === actualUserId) {
        userVote = vote.vote_type;
      }
    });

    const response = { 
      success: true, 
      message: 'Vote recorded successfully (NEW ENDPOINT).',
      commentId,
      upvotes,
      downvotes,
      totalVotes: upvotes + downvotes,
      userVote,
      debug: {
        commentUuid: commentUuid,
        votesCount: votes?.length || 0,
        votes: votes,
        actualUserId,
        voteType
      }
    };

    console.log('Final response:', response);
    return NextResponse.json(response);
  } catch (error) {
    console.error('Error processing comment vote:', error);
    return NextResponse.json({ error: 'Internal server error', details: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
