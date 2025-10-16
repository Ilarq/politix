import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    console.log('Adding political_affiliation column to user_discussion_replies table...');

    // Add the political_affiliation column if it doesn't exist
    const { data, error } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE user_discussion_replies 
        ADD COLUMN IF NOT EXISTS political_affiliation TEXT DEFAULT 'Not Affiliated';
      `
    });

    if (error) {
      console.error('Error adding political_affiliation column:', error);
      return NextResponse.json({ 
        error: 'Failed to add political_affiliation column', 
        details: error.message 
      }, { status: 500 });
    }

    console.log('Successfully added political_affiliation column');
    return NextResponse.json({ 
      success: true, 
      message: 'political_affiliation column added successfully' 
    });

  } catch (error) {
    console.error('Error in add-political-affiliation-column:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
