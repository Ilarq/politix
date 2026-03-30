import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    // This endpoint creates the referral tables if they don't exist
    // Run this once to set up the referral system

    // Note: Since Supabase client can't run raw SQL easily, this provides
    // instructions for manual setup, or you can run the SQL script directly in Supabase dashboard
    
    return NextResponse.json({
      success: true,
      message: 'Please run the SQL script in your Supabase SQL editor',
      sqlScript: 'create-referral-tables.sql',
      instructions: [
        '1. Go to your Supabase dashboard',
        '2. Navigate to SQL Editor',
        '3. Copy the contents of frontend/create-referral-tables.sql',
        '4. Paste and run the SQL script',
        '5. The referral system will be ready to use!'
      ]
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Failed to set up referral system',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}






