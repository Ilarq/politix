import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    // Get counts before deletion
    const { count: commentsBefore } = await supabase
      .from('comments')
      .select('*', { count: 'exact', head: true });
    
    const { count: votesBefore } = await supabase
      .from('comment_votes')
      .select('*', { count: 'exact', head: true });

    // Step 1: Delete all comment votes first
    const { error: votesError } = await supabase
      .from('comment_votes')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all (using a condition that's always true)
    
    if (votesError) {
      // Try batch deletion if the above fails
      let hasMore = true;
      while (hasMore) {
        const { data: voteBatch } = await supabase
          .from('comment_votes')
          .select('id')
          .limit(1000);
        
        if (voteBatch && voteBatch.length > 0) {
          const voteIds = voteBatch.map(v => v.id);
          await supabase
            .from('comment_votes')
            .delete()
            .in('id', voteIds);
          
          if (voteBatch.length < 1000) {
            hasMore = false;
          }
        } else {
          hasMore = false;
        }
      }
    }

    // Step 2: Delete all comments (including replies)
    // Delete in batches to handle large datasets
    let deletedComments = 0;
    let hasMore = true;
    
    while (hasMore) {
      const { data: commentBatch } = await supabase
        .from('comments')
        .select('id')
        .limit(1000);
      
      if (commentBatch && commentBatch.length > 0) {
        const commentIds = commentBatch.map(c => c.id);
        const { error: deleteError } = await supabase
          .from('comments')
          .delete()
          .in('id', commentIds);
        
        if (deleteError) {
          return NextResponse.json({
            success: false,
            error: 'Failed to delete comments',
            details: deleteError.message
          }, { status: 500 });
        }
        
        deletedComments += commentIds.length;
        
        // If we got less than 1000, we're done
        if (commentBatch.length < 1000) {
          hasMore = false;
        }
      } else {
        hasMore = false;
      }
    }

    // Verify deletion
    const { count: commentsAfter } = await supabase
      .from('comments')
      .select('*', { count: 'exact', head: true });
    
    const { count: votesAfter } = await supabase
      .from('comment_votes')
      .select('*', { count: 'exact', head: true });

    return NextResponse.json({
      success: true,
      message: 'All comments and replies cleared successfully',
      results: {
        commentsDeleted: commentsBefore || 0,
        votesDeleted: votesBefore || 0,
        remainingComments: commentsAfter || 0,
        remainingVotes: votesAfter || 0
      }
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Failed to clear comments',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}



