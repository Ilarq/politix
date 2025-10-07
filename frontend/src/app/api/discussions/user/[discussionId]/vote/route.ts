import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;
    const body = await request.json();
    const { voteType } = body; // 'upvote' or 'downvote'
    
    if (!voteType || !['upvote', 'downvote'].includes(voteType)) {
      return NextResponse.json({ 
        error: 'Invalid vote type. Must be "upvote" or "downvote"' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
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

    // Update vote counts
    const newUpvotes = voteType === 'upvote' ? discussion.upvotes + 1 : discussion.upvotes;
    const newDownvotes = voteType === 'downvote' ? discussion.downvotes + 1 : discussion.downvotes;

    const { data: updatedDiscussion, error: updateError } = await supabase
      .from('user_discussions')
      .update({
        upvotes: newUpvotes,
        downvotes: newDownvotes
      })
      .eq('id', discussionId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating discussion votes:', updateError);
      return NextResponse.json({ error: 'Failed to update votes' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      discussion: updatedDiscussion,
      upvotes: newUpvotes,
      downvotes: newDownvotes
    });
  } catch (error) {
    console.error('Error voting on discussion:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
