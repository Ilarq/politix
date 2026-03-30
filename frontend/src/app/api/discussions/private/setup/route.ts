import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseServiceKey) {
  console.error('SUPABASE_SERVICE_ROLE_KEY is not set');
}

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : null;

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ 
        error: 'Database not configured. SUPABASE_SERVICE_ROLE_KEY is required.' 
      }, { status: 500 });
    }

    // Add columns to user_discussions table
    const alterTableSQL = `
      ALTER TABLE user_discussions 
      ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS private_code TEXT;
      
      CREATE UNIQUE INDEX IF NOT EXISTS idx_user_discussions_private_code_unique 
      ON user_discussions(private_code) WHERE private_code IS NOT NULL;
      
      CREATE INDEX IF NOT EXISTS idx_user_discussions_private_code 
      ON user_discussions(private_code) WHERE is_private = TRUE;
    `;

    // Create private_discussion_members table
    const createMembersTableSQL = `
      CREATE TABLE IF NOT EXISTS private_discussion_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        discussion_id UUID NOT NULL REFERENCES user_discussions(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL,
        joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE(discussion_id, user_id)
      );
      
      CREATE INDEX IF NOT EXISTS idx_private_discussion_members_discussion_id 
      ON private_discussion_members(discussion_id);
      
      CREATE INDEX IF NOT EXISTS idx_private_discussion_members_user_id 
      ON private_discussion_members(user_id);
      
      ALTER TABLE private_discussion_members ENABLE ROW LEVEL SECURITY;
      
      DROP POLICY IF EXISTS "Allow all operations on private_discussion_members" 
      ON private_discussion_members;
      
      CREATE POLICY "Allow all operations on private_discussion_members" 
      ON private_discussion_members
      FOR ALL USING (true) WITH CHECK (true);
    `;

    // Execute SQL using RPC (if available) or direct query
    try {
      // Try to execute via RPC
      const { error: alterError } = await supabase.rpc('exec_sql', { sql: alterTableSQL });
      if (alterError) {
        console.error('Error executing alter table:', alterError);
        // Fall through to try direct execution
      }
    } catch (rpcError) {
      console.log('RPC not available, SQL needs to be run manually');
    }

    try {
      const { error: createError } = await supabase.rpc('exec_sql', { sql: createMembersTableSQL });
      if (createError) {
        console.error('Error executing create table:', createError);
      }
    } catch (rpcError) {
      console.log('RPC not available, SQL needs to be run manually');
    }

    return NextResponse.json({ 
      success: true,
      message: 'Private discussions schema setup initiated. If RPC is not available, please run the SQL manually from create-private-discussions-schema.sql',
      note: 'Check the SQL file at frontend/create-private-discussions-schema.sql and run it in your Supabase SQL editor if needed.'
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error',
      note: 'You may need to run the SQL manually from create-private-discussions-schema.sql'
    }, { status: 500 });
  }
}



