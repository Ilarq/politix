import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Checking user_discussions table...');

    // First, let's see what's in the table
    const { data: existingDiscussions, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*');

    if (fetchError) {
      console.error('Error fetching existing discussions:', fetchError);
      return NextResponse.json({ 
        error: 'Failed to fetch existing discussions',
        details: fetchError.message,
        code: fetchError.code
      }, { status: 500 });
    }

    console.log(`Found ${existingDiscussions?.length || 0} existing discussions`);
    
    // Log the structure of existing discussions
    if (existingDiscussions && existingDiscussions.length > 0) {
      console.log('Sample discussion structure:', existingDiscussions[0]);
    }

    // Try to delete all existing discussions to start fresh
    console.log('Clearing all existing discussions...');
    const { error: deleteError } = await supabase
      .from('user_discussions')
      .delete()
      .neq('id', 'non-existent-id'); // This will delete all rows

    if (deleteError) {
      console.error('Error clearing discussions:', deleteError);
      return NextResponse.json({ 
        error: 'Failed to clear discussions',
        details: deleteError.message,
        code: deleteError.code
      }, { status: 500 });
    }

    console.log('Successfully cleared all discussions');

    // Now try to create a test discussion
    const testDiscussion = {
      id: `test-disc-${Date.now()}`,
      user_id: 'test-user-123',
      title: 'Test Discussion',
      content: 'This is a test discussion',
      article_id: 'test-article-123',
      type: 'test',
      author: 'Test User',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    console.log('Attempting to create test discussion...');
    const { data: savedDiscussion, error: insertError } = await supabase
      .from('user_discussions')
      .insert([testDiscussion])
      .select()
      .single();

    if (insertError) {
      console.error('Error creating test discussion:', insertError);
      return NextResponse.json({ 
        error: 'Failed to create test discussion',
        details: insertError.message,
        code: insertError.code,
        hint: insertError.hint
      }, { status: 500 });
    }

    console.log('Successfully created test discussion:', savedDiscussion);

    return NextResponse.json({ 
      success: true, 
      message: 'User discussions table is working correctly',
      testDiscussion: savedDiscussion,
      clearedDiscussions: existingDiscussions?.length || 0
    });
  } catch (error) {
    console.error('Error during user discussions table check:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
