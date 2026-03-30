import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

/** Small batches: PostgREST encodes `.in('id', ids)` in the URL; ~1000 UUIDs exceeds limits → generic "Bad Request". */
const DELETE_IN_CHUNK = 40;

function supabaseErrorPayload(err: { message?: string; code?: string; details?: string; hint?: string }) {
  return {
    message: err.message,
    code: err.code,
    details: err.details,
    hint: err.hint,
  };
}

export async function POST(_request: NextRequest) {
  try {
    if (!supabaseAdmin) {
      return NextResponse.json(
        {
          success: false,
          error: 'Server misconfigured',
          details:
            'SUPABASE_SERVICE_ROLE_KEY is required in .env.local so this route can delete all comments (anon key is blocked by RLS).',
        },
        { status: 503 }
      );
    }

    const supabase = supabaseAdmin;
    // Get counts before deletion
    const { count: commentsBefore } = await supabase
      .from('comments')
      .select('*', { count: 'exact', head: true });
    
    const { count: votesBefore } = await supabase
      .from('comment_votes')
      .select('*', { count: 'exact', head: true });

    // Step 1: Delete all comment votes (chunked — avoids URL length limits)
    let deletedVotes = 0;
    for (;;) {
      const { data: voteBatch, error: selectVotesErr } = await supabase
        .from('comment_votes')
        .select('id')
        .limit(DELETE_IN_CHUNK);

      if (selectVotesErr) {
        return NextResponse.json(
          {
            success: false,
            error: 'Failed to read comment_votes for deletion',
            supabase: supabaseErrorPayload(selectVotesErr),
          },
          { status: 500 }
        );
      }
      if (!voteBatch?.length) break;

      const { error: delVotesErr } = await supabase
        .from('comment_votes')
        .delete()
        .in(
          'id',
          voteBatch.map((v) => v.id)
        );

      if (delVotesErr) {
        return NextResponse.json(
          {
            success: false,
            error: 'Failed to delete comment_votes',
            supabase: supabaseErrorPayload(delVotesErr),
          },
          { status: 500 }
        );
      }
      deletedVotes += voteBatch.length;
    }

    // Step 2: Delete all comments (including replies), small `.in()` chunks
    let deletedComments = 0;
    for (;;) {
      const { data: commentBatch, error: selectCommentsErr } = await supabase
        .from('comments')
        .select('id')
        .limit(DELETE_IN_CHUNK);

      if (selectCommentsErr) {
        return NextResponse.json(
          {
            success: false,
            error: 'Failed to read comments for deletion',
            supabase: supabaseErrorPayload(selectCommentsErr),
          },
          { status: 500 }
        );
      }
      if (!commentBatch?.length) break;

      const { error: deleteError } = await supabase
        .from('comments')
        .delete()
        .in(
          'id',
          commentBatch.map((c) => c.id)
        );

      if (deleteError) {
        return NextResponse.json(
          {
            success: false,
            error: 'Failed to delete comments',
            supabase: supabaseErrorPayload(deleteError),
          },
          { status: 500 }
        );
      }

      deletedComments += commentBatch.length;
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
        commentsRemovedInPass: deletedComments,
        votesDeleted: votesBefore || 0,
        votesRemovedInPass: deletedVotes,
        remainingComments: commentsAfter || 0,
        remainingVotes: votesAfter || 0,
      },
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Failed to clear comments',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}






