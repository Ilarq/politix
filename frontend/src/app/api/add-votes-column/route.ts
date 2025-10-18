import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: NextRequest) {
  try {
    
    // Check if votes column already exists by trying to select it
    const { data: testData, error: testError } = await supabase
      .from('user_discussions')
      .select('votes')
      .limit(1);

    if (!testError) {
      return NextResponse.json({ 
        success: true, 
        message: 'votes column already exists',
        columnExists: true
      });
    }

    // If we get here, the column doesn't exist
    // We'll need to add it manually in Supabase SQL editor
    return NextResponse.json({ 
      error: 'votes column does not exist',
      message: 'Please add the votes column manually in Supabase SQL editor',
      sql: `
-- Run this SQL in Supabase SQL editor:
ALTER TABLE user_discussions 
ADD COLUMN IF NOT EXISTS votes TEXT DEFAULT '{}';
      `
    }, { status: 404 });

  } catch (error) {
    console.error('Error in add-votes-column:', error);
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : String(error) 
    }, { status: 500 });
  }
}
