import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    console.log('Checking if user_preferences table exists...');
    
    // Try to query the table to see if it exists
    const { data, error } = await supabase
      .from('user_preferences')
      .select('*')
      .limit(1);

    if (error) {
      console.log('Table does not exist, creating it...');
      
      // If table doesn't exist, we need to create it via SQL
      // Since we can't use exec_sql, we'll return instructions for manual creation
      return NextResponse.json({ 
        error: 'Table does not exist',
        instructions: 'Please run the following SQL in your Supabase SQL editor:',
        sql: `
          CREATE TABLE IF NOT EXISTS user_preferences (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id TEXT NOT NULL,
            key TEXT NOT NULL,
            value TEXT NOT NULL,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            UNIQUE(user_id, key)
          );
        `
      }, { status: 404 });
    }

    console.log('Table exists and is accessible');
    return NextResponse.json({ success: true, message: 'Table exists', data });
  } catch (error) {
    console.error('Error checking user_preferences table:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
