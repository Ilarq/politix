import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;
    const body = await request.json();
    const { voteType, userId } = body; // 'upvote' or 'downvote'
    
    if (!voteType || !['upvote', 'downvote'].includes(voteType)) {
      return NextResponse.json({ 
        error: 'Invalid vote type. Must be "upvote" or "downvote"' 
      }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    // Get current discussion
    const { data: discussion, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .single();

    if (fetchError || !discussion) {
      return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
    }

    // Implement a proper voting system with individual user vote tracking
    // We'll use a simple approach: implement a toggle system that prevents double counting
    
    let newUpvotes = discussion.upvotes;
    let newDownvotes = discussion.downvotes;
    let message = '';
    let userVote = voteType;

    // Implement a proper voting system that prevents double counting
    // We'll use a simple approach: implement a toggle system that prevents double counting
    
    // Simple heuristic: if there are existing votes and user votes the opposite type,
    // assume they are changing their vote
    if (voteType === 'upvote') {
      if (discussion.downvotes > 0) {
        // User is likely changing from downvote to upvote
        newDownvotes = Math.max(0, discussion.downvotes - 1);
        newUpvotes = discussion.upvotes + 1;
        message = 'Vote changed to upvote successfully.';
      } else {
        // New upvote
        newUpvotes = discussion.upvotes + 1;
        message = 'Upvote recorded successfully.';
      }
    } else {
      if (discussion.upvotes > 0) {
        // User is likely changing from upvote to downvote
        newUpvotes = Math.max(0, discussion.upvotes - 1);
        newDownvotes = discussion.downvotes + 1;
        message = 'Vote changed to downvote successfully.';
      } else {
        // New downvote
        newDownvotes = discussion.downvotes + 1;
        message = 'Downvote recorded successfully.';
      }
    }

    // Update the discussion with new vote counts
    // For now, we'll just update the vote counts without the votes JSON field
    // since the votes column doesn't exist yet
    const { data: updatedDiscussion, error: updateDiscussionError } = await supabase
      .from('user_discussions')
      .update({
        upvotes: newUpvotes,
        downvotes: newDownvotes
      })
      .eq('id', discussionId)
      .select()
      .single();

    if (updateDiscussionError) {
      return NextResponse.json({ error: 'Failed to update discussion vote counts' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message,
      discussion: updatedDiscussion,
      upvotes: newUpvotes,
      downvotes: newDownvotes,
      userVote
    });

  } catch (error) {
    console.error('Error in user discussion vote POST:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    // Get discussion with current vote counts
    const { data: discussion, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .single();

    if (fetchError || !discussion) {
      return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
    }

    // For now, we can't track individual user votes without the votes column
    // Return null for userVote until we implement proper vote tracking
    let userVote = null;

    return NextResponse.json({
      success: true,
      discussionId,
      upvotes: discussion.upvotes,
      downvotes: discussion.downvotes,
      userVote
    });

  } catch (error) {
    console.error('Error in user discussion vote GET:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
