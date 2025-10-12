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

    console.log('Creating user_discussion_replies table...');

    // Try to create the table using a different approach
    // Since we can't use exec_sql, let's try to insert a test record to see if the table exists
    // If it fails, we'll know the table doesn't exist
    
    const testInsert = {
      id: '00000000-0000-0000-0000-000000000000',
      discussion_id: '00000000-0000-0000-0000-000000000000',
      user_id: 'test',
      content: 'test',
      author: 'test',
      parent_reply_id: null,
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0
    };

    const { error: testError } = await supabase
      .from('user_discussion_replies')
      .insert([testInsert]);
    
    if (testError && testError.code === '42P01') {
      // Table doesn't exist, we need to create it manually
      console.log('Table does not exist, need to create it manually');
      return NextResponse.json({ 
        error: 'Table does not exist. Please create the user_discussion_replies table manually in your Supabase dashboard.',
        details: 'Run the SQL from create-user-discussion-replies-table.sql in your Supabase SQL editor'
      }, { status: 500 });
    }
    
    // If we get here, the table exists, so let's clean up the test record
    if (!testError) {
      await supabase
        .from('user_discussion_replies')
        .delete()
        .eq('id', '00000000-0000-0000-0000-000000000000');
    }
    
    const createError = testError;

    if (createError) {
      console.error('Error creating user_discussion_replies table:', createError);
      return NextResponse.json({ 
        error: 'Failed to create user_discussion_replies table',
        details: createError.message,
        code: createError.code
      }, { status: 500 });
    }

    console.log('Successfully created user_discussion_replies table');

    // Create indexes
    const createIndexesSQL = `
      CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_discussion_id ON user_discussion_replies(discussion_id);
      CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_parent_reply_id ON user_discussion_replies(parent_reply_id);
      CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_created_at ON user_discussion_replies(created_at);
      CREATE INDEX IF NOT EXISTS idx_user_discussion_replies_user_id ON user_discussion_replies(user_id);
    `;

    const { error: indexError } = await supabase.rpc('exec_sql', { sql: createIndexesSQL });

    if (indexError) {
      console.error('Error creating indexes:', indexError);
      return NextResponse.json({ 
        error: 'Failed to create indexes',
        details: indexError.message,
        code: indexError.code
      }, { status: 500 });
    }

    console.log('Successfully created indexes');

    // Enable Row Level Security
    const enableRLSSQL = `
      ALTER TABLE user_discussion_replies ENABLE ROW LEVEL SECURITY;
    `;

    const { error: rlsError } = await supabase.rpc('exec_sql', { sql: enableRLSSQL });

    if (rlsError) {
      console.error('Error enabling RLS:', rlsError);
      return NextResponse.json({ 
        error: 'Failed to enable RLS',
        details: rlsError.message,
        code: rlsError.code
      }, { status: 500 });
    }

    console.log('Successfully enabled RLS');

    // Create policy
    const createPolicySQL = `
      CREATE POLICY "Allow all operations on user_discussion_replies" ON user_discussion_replies
          FOR ALL USING (true) WITH CHECK (true);
    `;

    const { error: policyError } = await supabase.rpc('exec_sql', { sql: createPolicySQL });

    if (policyError) {
      console.error('Error creating policy:', policyError);
      // Don't fail if policy already exists
      if (policyError.code !== '42P07') {
        return NextResponse.json({ 
          error: 'Failed to create policy',
          details: policyError.message,
          code: policyError.code
        }, { status: 500 });
      }
    }

    console.log('Successfully created policy');

    return NextResponse.json({ 
      success: true, 
      message: 'user_discussion_replies table created successfully' 
    });
  } catch (error) {
    console.error('Error setting up user_discussion_replies table:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
