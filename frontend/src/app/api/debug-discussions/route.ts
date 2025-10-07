import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, content, articleId, type } = body;
    
    console.log('Debug: Received data:', { title, content, articleId, type });
    
    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Test simple insert first
    const testDiscussion = {
      title: title || 'Test Title',
      content: content || 'Test Content',
      author: 'Test User',
      user_id: 'test-user-123',
      article_id: articleId || 'test-article-123',
      type: type || 'user'
    };

    console.log('Debug: Attempting to insert:', testDiscussion);

    const { data: savedDiscussion, error } = await supabase
      .from('discussions')
      .insert([testDiscussion])
      .select()
      .single();

    if (error) {
      console.error('Debug: Supabase error:', error);
      return NextResponse.json({ 
        error: 'Failed to save discussion',
        details: error.message,
        code: error.code
      }, { status: 500 });
    }

    console.log('Debug: Successfully saved:', savedDiscussion);

    return NextResponse.json({ 
      success: true, 
      discussion: savedDiscussion 
    });
  } catch (error) {
    console.error('Debug: General error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
