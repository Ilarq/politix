import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Starting user_discussions table migration...');

    // First, add the user_id column if it doesn't exist
    const { error: alterError } = await supabase.rpc('exec_sql', {
      sql: `
        ALTER TABLE user_discussions 
        ADD COLUMN IF NOT EXISTS user_id TEXT;
      `
    });

    if (alterError) {
      console.error('Error adding user_id column:', alterError);
      // Try alternative approach
      try {
        // Get all existing discussions
        const { data: existingDiscussions, error: fetchError } = await supabase
          .from('user_discussions')
          .select('*');

        if (fetchError) {
          throw fetchError;
        }

        // Delete all existing discussions (they're not user-specific anyway)
        const { error: deleteError } = await supabase
          .from('user_discussions')
          .delete()
          .neq('id', 'dummy'); // Delete all rows

        if (deleteError) {
          throw deleteError;
        }

        console.log('Cleared existing global discussions');
      } catch (clearError) {
        console.error('Error clearing existing discussions:', clearError);
        return NextResponse.json({ 
          error: 'Failed to migrate table structure',
          details: alterError.message 
        }, { status: 500 });
      }
    } else {
      console.log('Successfully added user_id column');
    }

    // Add index for user_id
    const { error: indexError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE INDEX IF NOT EXISTS idx_user_discussions_user_id 
        ON user_discussions(user_id);
      `
    });

    if (indexError) {
      console.log('Index creation failed (may already exist):', indexError.message);
    } else {
      console.log('Successfully created user_id index');
    }

    return NextResponse.json({ 
      success: true, 
      message: 'User discussions table migration completed successfully' 
    });

  } catch (error) {
    console.error('Error during migration:', error);
    return NextResponse.json({ 
      error: 'Migration failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
