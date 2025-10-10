import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    console.log('Testing service role key...');
    
    if (!supabaseAdmin) {
      return NextResponse.json({ 
        error: 'Supabase admin not configured',
        debug: {
          hasUrl: !!process.env.NEXT_PUBLIC_SUPABASE_URL,
          hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
          urlPrefix: process.env.NEXT_PUBLIC_SUPABASE_URL?.substring(0, 20),
          serviceKeyPrefix: process.env.SUPABASE_SERVICE_ROLE_KEY?.substring(0, 20)
        }
      }, { status: 500 });
    }
    
    // Test basic connection
    const { data, error } = await supabaseAdmin
      .from('votes')
      .select('count')
      .limit(1);
    
    if (error) {
      return NextResponse.json({ 
        error: 'Database connection failed', 
        details: error
      }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      message: 'Service role key is working',
      data: { connectionTest: 'passed' }
    });
    
  } catch (error) {
    return NextResponse.json({ 
      error: 'Test failed',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
