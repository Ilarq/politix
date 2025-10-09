import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ 
        error: 'Supabase client not initialized',
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      }, { status: 500 });
    }

    // Check if votes table exists and get its structure
    const { data: votesData, error: votesError } = await supabase
      .from('votes')
      .select('*')
      .limit(10);

    // Check if articles table exists and get its structure
    const { data: articlesData, error: articlesError } = await supabase
      .from('articles')
      .select('*')
      .limit(10);

    // Get table info (simplified)
    let tableInfo = null;
    let tableError = 'RPC not available';

    return NextResponse.json({
      success: true,
      supabaseConnected: true,
      votesTable: {
        data: votesData,
        error: votesError,
        count: votesData?.length || 0
      },
      articlesTable: {
        data: articlesData,
        error: articlesError,
        count: articlesData?.length || 0
      },
      tableInfo: {
        data: tableInfo,
        error: tableError
      },
      env: {
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      }
    });
  } catch (error) {
    return NextResponse.json({ 
      error: 'Failed to connect to database',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
