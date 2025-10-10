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

    console.log('Testing Supabase connection and table structure...');

    // Test basic connection to user_discussions table
    const { data: testData, error: testError } = await supabase
      .from('user_discussions')
      .select('id')
      .limit(1);

    if (testError) {
      console.error('Supabase connection error:', testError);
      return NextResponse.json({ 
        error: 'Supabase connection failed',
        details: testError.message,
        code: testError.code,
        hint: testError.hint
      }, { status: 500 });
    }

    console.log('Supabase connection successful');

    // Try to get table structure by selecting all columns
    const { data: allDiscussions, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .limit(5);

    if (fetchError) {
      console.error('Error fetching discussions:', fetchError);
      return NextResponse.json({ 
        error: 'Failed to fetch discussions',
        details: fetchError.message,
        code: fetchError.code,
        hint: fetchError.hint
      }, { status: 500 });
    }

    console.log(`Found ${allDiscussions?.length || 0} discussions`);
    
    // Log the structure of the first discussion if any exist
    let tableStructure = null;
    if (allDiscussions && allDiscussions.length > 0) {
      tableStructure = Object.keys(allDiscussions[0]);
      console.log('Table structure:', tableStructure);
      console.log('Sample discussion:', allDiscussions[0]);
    }

    // Try to create a simple test discussion
    const simpleTestDiscussion = {
      id: randomUUID(), // Use proper UUID format
      user_id: 'test-user-simple',
      title: 'Simple Test',
      content: 'Simple test content',
      article_id: 'simple-test-article',
      type: 'test',
      author: 'Test Author',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    console.log('Attempting to create simple test discussion...');
    const { data: savedDiscussion, error: insertError } = await supabase
      .from('user_discussions')
      .insert([simpleTestDiscussion])
      .select()
      .single();

    if (insertError) {
      console.error('Error creating simple test discussion:', insertError);
      return NextResponse.json({ 
        error: 'Failed to create simple test discussion',
        details: insertError.message,
        code: insertError.code,
        hint: insertError.hint,
        tableStructure: tableStructure
      }, { status: 500 });
    }

    console.log('Successfully created simple test discussion:', savedDiscussion);

    // Clean up the test discussion
    const { error: deleteError } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', simpleTestDiscussion.id);

    if (deleteError) {
      console.error('Error cleaning up test discussion:', deleteError);
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Supabase connection and table operations working correctly',
      tableStructure: tableStructure,
      existingDiscussionsCount: allDiscussions?.length || 0,
      testDiscussion: savedDiscussion
    });
  } catch (error) {
    console.error('Error during Supabase test:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}