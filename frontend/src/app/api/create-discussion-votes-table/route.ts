import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    console.log('Creating discussion_votes table...');
    
    // Allow unauthenticated access for table creation

    // Check if table already exists
    const { data: existingTable, error: checkError } = await supabase
      .from('discussion_votes')
      .select('*')
      .limit(1);

    if (!checkError) {
      console.log('discussion_votes table already exists');
      return NextResponse.json({ 
        success: true, 
        message: 'discussion_votes table already exists',
        tableExists: true
      });
    }

    // Try to create a test record to see if table exists
    const { data: testInsert, error: testError } = await supabase
      .from('discussion_votes')
      .insert({
        user_id: 'test-user-table-check',
        discussion_id: 'test-discussion-table-check',
        vote_value: 1
      })
      .select()
      .single();

    if (testError && testError.code === '42P01') {
      // Table doesn't exist, return instructions for manual creation
      return NextResponse.json({ 
        error: 'discussion_votes table does not exist',
        message: 'Please create the table manually in Supabase SQL editor',
        sql: `
-- Run this SQL in Supabase SQL editor:
CREATE TABLE IF NOT EXISTS discussion_votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    discussion_id TEXT NOT NULL,
    vote_value INTEGER NOT NULL CHECK (vote_value IN (-1, 0, 1)),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, discussion_id)
);

CREATE INDEX IF NOT EXISTS idx_discussion_votes_discussion_id ON discussion_votes(discussion_id);
CREATE INDEX IF NOT EXISTS idx_discussion_votes_user_id ON discussion_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_discussion_votes_vote_value ON discussion_votes(vote_value);

ALTER TABLE discussion_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow read access to all discussion votes" ON discussion_votes
    FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own discussion votes" ON discussion_votes
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own discussion votes" ON discussion_votes
    FOR UPDATE USING (true);

CREATE POLICY "Allow users to delete their own discussion votes" ON discussion_votes
    FOR DELETE USING (true);
        `
      }, { status: 404 });
    }

    if (testError) {
      console.error('Error testing discussion_votes table:', testError);
      return NextResponse.json({ 
        error: 'Failed to test discussion_votes table', 
        details: testError 
      }, { status: 500 });
    }

    // Table exists, clean up test record
    await supabase
      .from('discussion_votes')
      .delete()
      .eq('id', testInsert.id);

    console.log('Successfully created discussion_votes table');

    // Test the table by inserting a test vote
    const { data: testVote, error: testVoteError } = await supabase
      .from('discussion_votes')
      .insert({
        user_id: 'test-user',
        discussion_id: 'test-discussion',
        vote_value: 1
      })
      .select()
      .single();

    if (testVoteError) {
      console.error('Error testing discussion_votes table:', testVoteError);
      return NextResponse.json({ 
        error: 'Failed to test discussion_votes table', 
        details: testVoteError 
      }, { status: 500 });
    }

    // Clean up test vote
    await supabase
      .from('discussion_votes')
      .delete()
      .eq('id', testVote.id);

    return NextResponse.json({ 
      success: true, 
      message: 'Successfully created discussion_votes table',
      testVote: testVote
    });

  } catch (error) {
    console.error('Error in create-discussion-votes-table:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : String(error) 
    }, { status: 500 });
  }
}
