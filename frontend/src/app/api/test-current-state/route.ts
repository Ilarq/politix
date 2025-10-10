import { NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    message: 'Current state test',
    supabaseConfigured: !!supabase,
    timestamp: new Date().toISOString()
  });
}

export async function POST() {
  if (!supabase) {
    return NextResponse.json({
      error: 'Database not configured'
    }, { status: 500 });
  }

  try {
    // Test a simple insert
    const testArticleId = 'test-current-state-article';
    const testUserId = 'test-current-state-user';
    
    // Generate UUID
    const crypto = require('crypto');
    const hash = crypto.createHash('md5').update(testArticleId).digest('hex');
    const articleUuid = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;

    // Try to insert a vote
    const { error: insertError } = await supabase
      .from('votes')
      .insert({
        article_id: articleUuid,
        user_id: testUserId,
        vote_type: 1
      });

    if (insertError) {
      return NextResponse.json({
        success: false,
        error: 'Insert failed',
        details: insertError
      }, { status: 500 });
    }

    // Try to read the vote
    const { data: votes, error: readError } = await supabase
      .from('votes')
      .select('*')
      .eq('article_id', articleUuid);

    if (readError) {
      return NextResponse.json({
        success: false,
        error: 'Read failed',
        details: readError
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'Vote inserted and read successfully',
      votesCount: votes?.length || 0,
      votes: votes
    });

  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Unexpected error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
