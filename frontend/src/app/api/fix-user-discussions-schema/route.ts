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

    console.log('Starting comprehensive user_discussions schema fix...');

    // Step 1: Drop and recreate the table to ensure proper schema
    console.log('Step 1: Dropping and recreating user_discussions table...');
    
    const dropTableSQL = `DROP TABLE IF EXISTS user_discussions CASCADE;`;
    const { error: dropError } = await supabase.rpc('exec_sql', { sql: dropTableSQL });
    
    if (dropError) {
      console.error('Error dropping table:', dropError);
      // Continue anyway, table might not exist
    }

    // Step 2: Create the table with proper schema
    console.log('Step 2: Creating user_discussions table with proper schema...');
    
    const createTableSQL = `
      CREATE TABLE user_discussions (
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

    // Step 3: Create indexes
    console.log('Step 3: Creating indexes...');
    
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

    // Step 4: Enable RLS
    console.log('Step 4: Enabling Row Level Security...');
    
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

    // Step 5: Test the table with proper UUID
    console.log('Step 5: Testing table with proper UUID...');
    
    const testDiscussion = {
      id: randomUUID(), // Use proper UUID format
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

    console.log('Attempting to create test discussion with UUID:', testDiscussion.id);
    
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

    // Step 6: Clean up the test discussion
    console.log('Step 6: Cleaning up test discussion...');
    
    const { error: deleteError } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', testDiscussion.id);

    if (deleteError) {
      console.error('Error cleaning up test discussion:', deleteError);
    }

    // Step 7: Verify table structure
    console.log('Step 7: Verifying table structure...');
    
    const { data: structureData, error: structureError } = await supabase
      .from('user_discussions')
      .select('*')
      .limit(1);

    if (structureError) {
      console.error('Error verifying table structure:', structureError);
    } else {
      console.log('Table structure verified successfully');
    }

    return NextResponse.json({ 
      success: true, 
      message: 'User discussions table schema fixed successfully',
      testDiscussion: savedDiscussion,
      tableStructure: structureData && structureData.length > 0 ? Object.keys(structureData[0]) : null
    });

  } catch (error) {
    console.error('Error during schema fix:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
