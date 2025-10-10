import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { testId, userId } = body;
    
    console.log('Database test:', { testId, userId });
    
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }
    
    // Test 1: Check if we can insert into articles table
    const { data: articleData, error: articleError } = await supabase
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
    
    if (articleError) {
      console.error('Article insert error:', articleError);
      return NextResponse.json({ 
        error: 'Article insert failed', 
        details: articleError,
        success: false 
      }, { status: 500 });
    }
    
    console.log('Article inserted:', articleData);
    
    // Test 2: Check if we can insert into votes table
    const { data: voteData, error: voteError } = await supabase
      .from('votes')
      .insert({
        article_id: testId,
        user_id: userId,
        vote_type: 1
      })
      .select();
    
    if (voteError) {
      console.error('Vote insert error:', voteError);
      return NextResponse.json({ 
        error: 'Vote insert failed', 
        details: voteError,
        success: false 
      }, { status: 500 });
    }
    
    console.log('Vote inserted:', voteData);
    
    // Test 3: Check if we can fetch the vote
    const { data: fetchData, error: fetchError } = await supabase
      .from('votes')
      .select('*')
      .eq('article_id', testId)
      .eq('user_id', userId);
    
    if (fetchError) {
      console.error('Vote fetch error:', fetchError);
      return NextResponse.json({ 
        error: 'Vote fetch failed', 
        details: fetchError,
        success: false 
      }, { status: 500 });
    }
    
    console.log('Vote fetched:', fetchData);
    
    return NextResponse.json({ 
      success: true, 
      message: 'All tests passed',
      data: {
        article: articleData,
        vote: voteData,
        fetched: fetchData
      }
    });
    
  } catch (error) {
    console.error('Database test error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
