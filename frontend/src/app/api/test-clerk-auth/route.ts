import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    console.log('=== TEST CLERK AUTH ===');
    console.log('Request headers:', Object.fromEntries(request.headers.entries()));
    
    const authResult = await auth();
    console.log('Auth result:', authResult);
    
    return NextResponse.json({
      success: true,
      authResult,
      headers: Object.fromEntries(request.headers.entries()),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error in test clerk auth:', error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
