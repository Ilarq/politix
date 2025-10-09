import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Create comment_votes table
    const { error: createError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS comment_votes (
          id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
          comment_id UUID NOT NULL,
          user_id TEXT NOT NULL,
          vote_type INTEGER NOT NULL CHECK (vote_type IN (1, -1)),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          UNIQUE(comment_id, user_id)
        );
        
        CREATE INDEX IF NOT EXISTS idx_comment_votes_comment_id ON comment_votes(comment_id);
        CREATE INDEX IF NOT EXISTS idx_comment_votes_user_id ON comment_votes(user_id);
        
        -- Enable RLS
        ALTER TABLE comment_votes ENABLE ROW LEVEL SECURITY;
        
        -- Create policies
        CREATE POLICY IF NOT EXISTS "Allow all operations on comment_votes" ON comment_votes
          FOR ALL USING (true) WITH CHECK (true);
      `
    });

    if (createError) {
      console.error('Error creating comment_votes table:', createError);
      return NextResponse.json({
        error: 'Failed to create table',
        details: createError.message
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: 'comment_votes table created successfully'
    });

  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json({
      error: 'Internal server error',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
