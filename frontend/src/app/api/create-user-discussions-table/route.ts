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

    console.log('Creating user_discussions table...');

    // Create the user_discussions table
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS user_discussions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          article_id TEXT,
          type TEXT DEFAULT 'general',
          author TEXT DEFAULT 'You',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          upvotes INTEGER DEFAULT 0,
          downvotes INTEGER DEFAULT 0,
          comment_count INTEGER DEFAULT 0,
          top_comment JSONB
      );
    `;

    const { error: createError } = await supabase.rpc('exec_sql', { sql: createTableSQL });

    if (createError) {
      console.error('Error creating user_discussions table:', createError);
      return NextResponse.json({ 
        error: 'Failed to create user_discussions table',
        details: createError.message,
        code: createError.code
      }, { status: 500 });
    }

    console.log('Successfully created user_discussions table');

    // Create indexes
    const createIndexesSQL = `
      CREATE INDEX IF NOT EXISTS idx_user_discussions_user_id ON user_discussions(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_discussions_article_id ON user_discussions(article_id);
      CREATE INDEX IF NOT EXISTS idx_user_discussions_created_at ON user_discussions(created_at DESC);
    `;

    const { error: indexError } = await supabase.rpc('exec_sql', { sql: createIndexesSQL });

    if (indexError) {
      console.error('Error creating indexes:', indexError);
      // Don't fail the request for index errors
    }

    // Enable RLS
    const enableRLSSQL = `
      ALTER TABLE user_discussions ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Allow all operations on user_discussions" ON user_discussions
          FOR ALL USING (true) WITH CHECK (true);
    `;

    const { error: rlsError } = await supabase.rpc('exec_sql', { sql: enableRLSSQL });

    if (rlsError) {
      console.error('Error enabling RLS:', rlsError);
      // Don't fail the request for RLS errors
    }

    // Test the table by inserting a test record
    const testDiscussion = {
      id: randomUUID(), // Use proper UUID format
      user_id: 'test-user',
      title: 'Test Discussion',
      content: 'This is a test discussion',
      article_id: 'test-article',
      type: 'test',
      author: 'Test Author',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    const { data: insertedData, error: insertError } = await supabase
      .from('user_discussions')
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
      .from('user_discussions')
      .delete()
      .eq('id', testDiscussion.id);

    if (deleteError) {
      console.error('Error cleaning up test discussion:', deleteError);
    }

    return NextResponse.json({ 
      success: true, 
      message: 'user_discussions table created and tested successfully',
      testDiscussion: insertedData
    });
  } catch (error) {
    console.error('Error creating user_discussions table:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
