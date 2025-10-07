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

    console.log('Adding user_id and article_id columns to discussions table...');

    // First, check if the columns already exist by trying to select them
    const { data: testData, error: testError } = await supabase
      .from('discussions')
      .select('user_id, article_id')
      .limit(1);

    if (testError && testError.code === '42703') {
      // Column doesn't exist, need to add it
      console.log('user_id and article_id columns do not exist, adding them...');
      
      // Add user_id column
      const { error: userError } = await supabase.rpc('exec_sql', { 
        sql: 'ALTER TABLE discussions ADD COLUMN user_id TEXT;' 
      });

      if (userError) {
        console.error('Error adding user_id column:', userError);
        return NextResponse.json({ 
          error: 'Failed to add user_id column',
          details: userError.message,
          code: userError.code
        }, { status: 500 });
      }

      // Add article_id column
      const { error: articleError } = await supabase.rpc('exec_sql', { 
        sql: 'ALTER TABLE discussions ADD COLUMN article_id TEXT;' 
      });

      if (articleError) {
        console.error('Error adding article_id column:', articleError);
        return NextResponse.json({ 
          error: 'Failed to add article_id column',
          details: articleError.message,
          code: articleError.code
        }, { status: 500 });
      }

      console.log('Successfully added user_id and article_id columns');
    } else if (testError) {
      console.error('Error checking columns:', testError);
      return NextResponse.json({ 
        error: 'Failed to check columns',
        details: testError.message,
        code: testError.code
      }, { status: 500 });
    } else {
      console.log('user_id and article_id columns already exist');
    }

    // Test the table by inserting a test record
    const testDiscussion = {
      id: `test-${Date.now()}`,
      user_id: 'test-user',
      title: 'Test Discussion',
      content: 'This is a test discussion',
      article_id: 'test-article',
      author: 'Test Author',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0
    };

    const { data: insertedData, error: insertError } = await supabase
      .from('discussions')
      .insert([testDiscussion])
      .select()
      .single();

    if (insertError) {
      console.error('Error inserting test discussion:', insertError);
      return NextResponse.json({ 
        error: 'Failed to insert test discussion',
        details: insertError.message,
        code: insertError.code
      }, { status: 500 });
    }

    console.log('Successfully inserted test discussion:', insertedData);

    // Clean up the test record
    const { error: deleteError } = await supabase
      .from('discussions')
      .delete()
      .eq('id', testDiscussion.id);

    if (deleteError) {
      console.error('Error cleaning up test discussion:', deleteError);
    }

    return NextResponse.json({ 
      success: true, 
      message: 'discussions table updated and tested successfully',
      testDiscussion: insertedData
    });
  } catch (error) {
    console.error('Error updating discussions table:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
