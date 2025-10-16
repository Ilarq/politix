import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: NextRequest) {
  try {
    console.log('Creating user_discussion_reply_votes table...');

    // First, check if the table already exists
    const { data: existingTable, error: checkError } = await supabase
      .from('user_discussion_reply_votes')
      .select('id')
      .limit(1);

    if (!checkError) {
      console.log('user_discussion_reply_votes table already exists');
      return NextResponse.json({ 
        success: true, 
        message: 'user_discussion_reply_votes table already exists'
      });
    }

    // Try to create the table using a simple insert approach
    // This will fail if the table doesn't exist, which is what we want to detect
    console.log('Table does not exist, attempting to create it...');
    
    // Since we can't create tables directly via Supabase client, 
    // we'll return instructions for manual creation
    const createTableSQL = `
-- Run this SQL in your Supabase SQL editor:

CREATE TABLE IF NOT EXISTS user_discussion_reply_votes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  reply_id UUID NOT NULL REFERENCES user_discussion_replies(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  vote_type TEXT NOT NULL CHECK (vote_type IN ('upvote', 'downvote')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(reply_id, user_id)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_user_discussion_reply_votes_reply_id ON user_discussion_reply_votes(reply_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_reply_votes_user_id ON user_discussion_reply_votes(user_id);
CREATE INDEX IF NOT EXISTS idx_user_discussion_reply_votes_vote_type ON user_discussion_reply_votes(vote_type);

-- Enable RLS (Row Level Security)
ALTER TABLE user_discussion_reply_votes ENABLE ROW LEVEL SECURITY;

-- Create policies for RLS
CREATE POLICY IF NOT EXISTS "Users can view all reply votes" ON user_discussion_reply_votes
  FOR SELECT USING (true);
  
CREATE POLICY IF NOT EXISTS "Users can insert their own reply votes" ON user_discussion_reply_votes
  FOR INSERT WITH CHECK (true);
  
CREATE POLICY IF NOT EXISTS "Users can update their own reply votes" ON user_discussion_reply_votes
  FOR UPDATE USING (true);
  
CREATE POLICY IF NOT EXISTS "Users can delete their own reply votes" ON user_discussion_reply_votes
  FOR DELETE USING (true);
    `;

    return NextResponse.json({ 
      success: false, 
      message: 'Please create the table manually in Supabase SQL editor',
      sql: createTableSQL
    });

  } catch (error) {
    console.error('Error in create user discussion reply votes table:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
