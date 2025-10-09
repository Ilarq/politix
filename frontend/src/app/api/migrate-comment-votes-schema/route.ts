import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    console.log('Checking comment_votes table structure...');

    // First, check if the table exists and get its structure
    const { data: tableInfo, error: tableError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type, is_nullable, column_default')
      .eq('table_name', 'comment_votes')
      .order('ordinal_position');

    if (tableError) {
      console.error('Error fetching table info:', tableError);
      return NextResponse.json({
        error: 'Failed to fetch table info',
        details: tableError.message
      }, { status: 500 });
    }

    console.log('Current table structure:', tableInfo);

    // Check if vote_type is TEXT or SMALLINT
    const voteTypeColumn = tableInfo?.find(col => col.column_name === 'vote_type');
    
    if (!voteTypeColumn) {
      return NextResponse.json({
        error: 'comment_votes table does not exist or vote_type column not found',
        tableInfo
      }, { status: 500 });
    }

    console.log('vote_type column:', voteTypeColumn);

    // Test the current voting system
    const testCommentId = 'test-comment-schema-' + Date.now();
    const testUserId = 'test-user-schema-' + Date.now();
    
    try {
      // First ensure the comment exists
      const { error: commentError } = await supabase
        .from('comments')
        .upsert({
          id: testCommentId,
          content: 'Test comment for schema verification',
          author: 'System',
          article_id: 'test-article-schema',
          upvotes: 0,
          downvotes: 0
        });

      if (commentError) {
        console.log('Comment upsert error:', commentError);
      }

      // Test inserting a vote
      let voteValue;
      if (voteTypeColumn.data_type === 'text') {
        voteValue = 'upvote'; // Use string for TEXT column
      } else {
        voteValue = 1; // Use integer for SMALLINT column
      }

      const { data: voteData, error: voteError } = await supabase
        .from('comment_votes')
        .insert({
          comment_id: testCommentId,
          user_id: testUserId,
          vote_type: voteValue
        })
        .select();

      if (voteError) {
        console.error('Vote insert test failed:', voteError);
        return NextResponse.json({
          error: 'Vote insert test failed',
          details: voteError.message,
          tableInfo,
          voteTypeColumn,
          attemptedValue: voteValue
        }, { status: 500 });
      }

      console.log('Vote insert test successful:', voteData);

      // Test unique constraint by inserting the same vote again
      const { data: duplicateVoteData, error: duplicateError } = await supabase
        .from('comment_votes')
        .insert({
          comment_id: testCommentId,
          user_id: testUserId,
          vote_type: voteValue
        })
        .select();

      if (duplicateError) {
        if (duplicateError.code === '23505') {
          console.log('Unique constraint working correctly:', duplicateError.message);
        } else {
          console.error('Unexpected duplicate error:', duplicateError);
        }
      } else {
        console.log('WARNING: Unique constraint not working - duplicate vote inserted!');
      }

      // Clean up test data
      await supabase
        .from('comment_votes')
        .delete()
        .eq('comment_id', testCommentId);

      await supabase
        .from('comments')
        .delete()
        .eq('id', testCommentId);

      return NextResponse.json({
        success: true,
        message: 'Comment votes table structure verified',
        tableInfo,
        voteTypeColumn,
        testResult: 'Vote insert test passed',
        uniqueConstraintWorking: duplicateError?.code === '23505'
      });

    } catch (testError) {
      console.error('Test error:', testError);
      return NextResponse.json({
        error: 'Test failed',
        details: testError instanceof Error ? testError.message : String(testError),
        tableInfo,
        voteTypeColumn
      }, { status: 500 });
    }

  } catch (error) {
    console.error('Migration error:', error);
    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
