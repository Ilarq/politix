import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Testing user_discussions table...');

    // Test 1: Check if table exists by trying to select from it
    const { data: existingDiscussions, error: selectError } = await supabase
      .from('user_discussions')
      .select('*')
      .limit(5);

    if (selectError) {
      console.error('Error selecting from user_discussions table:', selectError);
      return NextResponse.json({ 
        error: 'user_discussions table does not exist or is not accessible',
        details: selectError
      }, { status: 500 });
    }

    console.log('Found existing discussions:', existingDiscussions?.length || 0);

    // Test 2: Try to insert a test discussion
    const testDiscussion = {
      id: randomUUID(),
      user_id: 'test-user-' + Date.now(),
      title: 'Test Discussion',
      content: 'This is a test discussion to verify the table works',
      article_id: 'test-article-' + Date.now(),
      type: 'test',
      author: 'Test Author'
    };

    console.log('Inserting test discussion:', testDiscussion);

    const { data: insertedDiscussion, error: insertError } = await supabase
      .from('user_discussions')
      .insert([testDiscussion])
      .select()
      .single();

    if (insertError) {
      console.error('Error inserting test discussion:', insertError);
      return NextResponse.json({ 
        error: 'Failed to insert test discussion',
        details: insertError
      }, { status: 500 });
    }

    console.log('Successfully inserted test discussion:', insertedDiscussion);

    // Test 3: Try to delete the test discussion
    const { error: deleteError } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', testDiscussion.id);

    if (deleteError) {
      console.error('Error deleting test discussion:', deleteError);
      return NextResponse.json({ 
        error: 'Failed to delete test discussion',
        details: deleteError
      }, { status: 500 });
    }

    console.log('Successfully deleted test discussion');

    return NextResponse.json({
      success: true,
      message: 'user_discussions table is working correctly',
      existingDiscussionsCount: existingDiscussions?.length || 0,
      testDiscussion: insertedDiscussion
    });

  } catch (error) {
    console.error('Error testing user_discussions table:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
