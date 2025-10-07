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

    console.log('Checking if user_discussions table exists...');

    // Try to select from user_discussions table
    const { data, error } = await supabase
      .from('user_discussions')
      .select('*')
      .limit(1);

    if (error) {
      console.error('Error accessing user_discussions table:', error);
      return NextResponse.json({ 
        error: 'user_discussions table error',
        details: error.message,
        code: error.code,
        hint: error.hint
      }, { status: 500 });
    }

    console.log('user_discussions table exists and is accessible');
    console.log('Sample data:', data);

    return NextResponse.json({ 
      success: true, 
      message: 'user_discussions table exists and is accessible',
      sampleData: data,
      tableExists: true
    });
  } catch (error) {
    console.error('Error checking user_discussions table:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
