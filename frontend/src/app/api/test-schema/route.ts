import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { testId, userId } = body;
    
    console.log('Schema test:', { testId, userId });
    
    if (!supabaseAdmin) {
      return NextResponse.json({ 
        error: 'Supabase admin not configured',
        debug: {
          hasUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
          hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY
        }
      }, { status: 500 });
    }
    
    // Test 1: Check articles table schema
    const { data: articlesSchema, error: articlesError } = await supabaseAdmin
      .from('articles')
      .select('*')
      .limit(1);
    
    if (articlesError) {
      console.error('Articles schema error:', articlesError);
      return NextResponse.json({ 
        error: 'Articles table error', 
        details: articlesError
      }, { status: 500 });
    }
    
    // Test 2: Check votes table schema
    const { data: votesSchema, error: votesError } = await supabaseAdmin
      .from('votes')
      .select('*')
      .limit(1);
    
    if (votesError) {
      console.error('Votes schema error:', votesError);
      return NextResponse.json({ 
        error: 'Votes table error', 
        details: votesError
      }, { status: 500 });
    }
    
    // Test 3: Try to insert a simple article
    const { data: articleInsert, error: articleInsertError } = await supabaseAdmin
      .from('articles')
      .insert({
        id: testId,
        title: `Test Article ${testId}`,
        content: `Test content for ${testId}`,
        source: 'Test',
        published_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      })
      .select();
    
    if (articleInsertError) {
      console.error('Article insert error:', articleInsertError);
      return NextResponse.json({ 
        error: 'Article insert failed', 
        details: articleInsertError
      }, { status: 500 });
    }
    
    // Test 4: Try to insert a simple vote
    const { data: voteInsert, error: voteInsertError } = await supabaseAdmin
      .from('votes')
      .insert({
        article_id: testId,
        user_id: userId,
        vote_type: 1
      })
      .select();
    
    if (voteInsertError) {
      console.error('Vote insert error:', voteInsertError);
      return NextResponse.json({ 
        error: 'Vote insert failed', 
        details: voteInsertError
      }, { status: 500 });
    }
    
    // Test 5: Fetch the vote back
    const { data: voteFetch, error: voteFetchError } = await supabaseAdmin
      .from('votes')
      .select('*')
      .eq('article_id', testId)
      .eq('user_id', userId);
    
    if (voteFetchError) {
      console.error('Vote fetch error:', voteFetchError);
      return NextResponse.json({ 
        error: 'Vote fetch failed', 
        details: voteFetchError
      }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'All tests passed',
      data: {
        articlesSchema: articlesSchema?.length || 0,
        votesSchema: votesSchema?.length || 0,
        articleInsert: articleInsert,
        voteInsert: voteInsert,
        voteFetch: voteFetch
      }
    });
    
  } catch (error) {
    console.error('Schema test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
