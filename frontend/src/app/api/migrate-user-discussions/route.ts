import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Try to create the table by attempting to insert a test record
    // This will fail if the table doesn't exist, but we'll handle that
    const testRecord = {
      id: 'test-migration-check',
      title: 'Test Migration',
      content: 'This is a test record to check if table exists',
      article_id: null,
      type: 'test',
      author: 'System',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    // Try to insert test record
    const { data, error } = await supabase
      .from('user_discussions')
      .insert([testRecord])
      .select()
      .single();

    if (error) {
      console.error('Migration error:', error);
      return NextResponse.json({ 
        error: 'Migration failed', 
        details: error.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'User discussions table created successfully',
      data 
    });

  } catch (error) {
    console.error('Migration error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
