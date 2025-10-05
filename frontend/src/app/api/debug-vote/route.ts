import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    const body = await request.json();
    const { articleId, voteType } = body;

    // Create the same hash as in the main vote API
    const articleIdHash = Buffer.from(articleId).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 36);
    
    // First, let's try to insert a vote without foreign key constraints
    const { data, error } = await supabase
      .from('votes')
      .insert({
        article_id: articleIdHash,
        user_id: 'test-user',
        vote_type: voteType
      })
      .select();

    if (error) {
      return NextResponse.json({ 
        success: false, 
        error: error.message,
        details: error,
        articleId,
        voteType
      });
    }

    return NextResponse.json({ 
      success: true, 
      data,
      message: 'Vote created successfully'
    });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
