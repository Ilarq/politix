import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    const body = await request.json();
    const voteType = body.voteType || body.vote || (body.value === 1 ? 'upvote' : body.value === -1 ? 'downvote' : null);
    
    if (!voteType) {
      return NextResponse.json({ error: 'Invalid vote type' }, { status: 400 });
    }

    // Get user ID from Clerk authentication or request body
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Comment vote API POST - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Comment vote API POST - Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no authenticated user ID, get from request body (for anonymous users)
    if (!userId) {
      userId = getUserIdFromRequest(body);
      console.log('Using user ID from request:', userId);
    } else {
      console.log('Using Clerk user ID:', userId);
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    console.log(`Processing vote for comment ${commentId}: ${voteType} by user ${userId}`);

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Convert vote type to text format expected by database
    const voteTypeText = voteType;

    // Check if user already voted on this comment
    const { data: existingVote, error: checkError } = await supabase
      .from('comment_votes')
      .select('*')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .single();

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116 means no rows found
      console.error('Error checking existing vote:', checkError);
      return NextResponse.json({ error: 'Failed to check existing vote' }, { status: 500 });
    }

    let result;
    if (existingVote) {
      // Update existing vote
      if (existingVote.vote_type === voteTypeText) {
        // Same vote type - remove the vote
        const { error: deleteError } = await supabase
          .from('comment_votes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', userId);

        if (deleteError) {
          console.error('Error removing vote:', deleteError);
          return NextResponse.json({ error: 'Failed to remove vote' }, { status: 500 });
        }
        console.log('Vote removed');
      } else {
        // Different vote type - update the vote
        const { error: updateError } = await supabase
          .from('comment_votes')
          .update({ vote_type: voteTypeText })
          .eq('comment_id', commentId)
          .eq('user_id', userId);

        if (updateError) {
          console.error('Error updating vote:', updateError);
          return NextResponse.json({ error: 'Failed to update vote' }, { status: 500 });
        }
        console.log('Vote updated');
      }
    } else {
      // Create new vote
      const { error: insertError } = await supabase
        .from('comment_votes')
        .insert({
          comment_id: commentId,
          user_id: userId,
          vote_type: voteTypeText
        });

      if (insertError) {
        console.error('Error inserting vote:', insertError);
        return NextResponse.json({ error: 'Failed to insert vote' }, { status: 500 });
      }
      console.log('Vote inserted');
    }

    // Get updated vote counts
    const { data: voteCounts, error: countError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (countError) {
      console.error('Error fetching vote counts:', countError);
      return NextResponse.json({ error: 'Failed to fetch vote counts' }, { status: 500 });
    }

    const upvotes = voteCounts?.filter(v => v.vote_type === 'upvote').length || 0;
    const downvotes = voteCounts?.filter(v => v.vote_type === 'downvote').length || 0;
    const totalVotes = upvotes + downvotes;
    const netScore = upvotes - downvotes;

    // Get user's current vote status
    const { data: userVoteData } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .single();

    const userVote = userVoteData?.vote_type === 'upvote' ? 1 : userVoteData?.vote_type === 'downvote' ? -1 : null;

    return NextResponse.json({
      success: true,
      upvotes,
      downvotes,
      totalVotes,
      netScore,
      userVote,
      votePercentage: totalVotes > 0 ? Math.round((upvotes / totalVotes) * 100) : 0
    });
  } catch (error) {
    console.error('Error processing comment vote:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { commentId: string } }
) {
  try {
    const { commentId } = params;
    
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

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get vote counts
    const { data: voteCounts, error: countError } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId);

    if (countError) {
      console.error('Error fetching vote counts:', countError);
      return NextResponse.json({ error: 'Failed to fetch vote counts' }, { status: 500 });
    }

    const upvotes = voteCounts?.filter(v => v.vote_type === 'upvote').length || 0;
    const downvotes = voteCounts?.filter(v => v.vote_type === 'downvote').length || 0;
    const totalVotes = upvotes + downvotes;
    const netScore = upvotes - downvotes;

    // Get user's current vote status
    const { data: userVoteData } = await supabase
      .from('comment_votes')
      .select('vote_type')
      .eq('comment_id', commentId)
      .eq('user_id', userId)
      .single();

    const userVote = userVoteData?.vote_type === 'upvote' ? 1 : userVoteData?.vote_type === 'downvote' ? -1 : null;

    return NextResponse.json({
      success: true,
      upvotes,
      downvotes,
      totalVotes,
      netScore,
      userVote,
      votePercentage: totalVotes > 0 ? Math.round((upvotes / totalVotes) * 100) : 0
    });
  } catch (error) {
    console.error('Error fetching comment vote counts:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

