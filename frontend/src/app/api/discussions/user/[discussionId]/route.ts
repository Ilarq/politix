import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { clerkClient } from '@clerk/nextjs/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;
    

    // Fetch the specific user discussion with vote counts
    const { data: discussion, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .single();

    if (error) {
      return NextResponse.json(
        { error: 'Failed to fetch discussion', details: error.message },
        { status: 500 }
      );
    }

    if (!discussion) {
      return NextResponse.json(
        { error: 'Discussion not found' },
        { status: 404 }
      );
    }

    // Fetch actual reply count
    const { data: replies, error: repliesError } = await supabase
      .from('user_discussion_replies')
      .select('id')
      .eq('discussion_id', discussionId);

    if (repliesError) {
    }

    const actualReplyCount = replies?.length || 0;


    // Use the author name directly from the database (set by our simple system)
    let authorName = discussion.author || 'Anonymous';
    let formattedDate = 'Unknown date';
    

    // Format the date properly
    if (discussion.created_at) {
      try {
        const date = new Date(discussion.created_at);
        formattedDate = date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (dateError) {
        formattedDate = 'Unknown date';
      }
    }

    // Recompute vote totals: seeded votes (stored) + actual user votes
    let mergedUpvotes = discussion.upvotes || 0;
    let mergedDownvotes = discussion.downvotes || 0;
    
    try {
      // Get actual user votes from discussion_votes table
      const { data: voteRows, error: votesErr } = await supabase
        .from('discussion_votes')
        .select('vote_value')
        .eq('discussion_id', discussionId);
      
      const storedUp = discussion.upvotes || 0;
      const storedDown = discussion.downvotes || 0;
      
      // Count actual user votes (if any)
      const actualUp = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === 1).length : 0;
      const actualDown = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === -1).length : 0;
      
      // REMOVED: Automatic vote seeding - discussions now start with 0-0 votes
      // Use actual user votes only
      mergedUpvotes = actualUp;
      mergedDownvotes = actualDown;
      
      // Update discussion with actual vote counts (no seeded votes)
      if (mergedUpvotes !== storedUp || mergedDownvotes !== storedDown) {
        await supabase
          .from('user_discussions')
          .update({ upvotes: mergedUpvotes, downvotes: mergedDownvotes })
          .eq('id', discussionId);
      }
    } catch (mergeErr) {
      // If error occurs, use stored values or 0
      mergedUpvotes = discussion.upvotes || 0;
      mergedDownvotes = discussion.downvotes || 0;
    }

    // Return the discussion with updated author name, formatted date, vote counts, and reply count
    const updatedDiscussion = {
      ...discussion,
      author: authorName,
      createdAt: discussion.created_at,
      formattedDate: formattedDate,
      upvotes: mergedUpvotes,
      downvotes: mergedDownvotes,
      replyCount: actualReplyCount,
      comment_count: actualReplyCount // Also update the comment_count field
    };

    
    return NextResponse.json({ discussion: updatedDiscussion });

  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
