import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    console.log('=== AUTH DEBUG ===');
    
    // Try to get user ID from Clerk authentication
    let userId = null;
    try {
      const authResult = await auth();
      console.log('Auth result:', JSON.stringify(authResult, null, 2));
      userId = authResult?.userId;
      console.log('Extracted userId:', userId);
    } catch (authError) {
      console.log('Auth error:', authError);
    }
    
    // Check headers
    const headers = Object.fromEntries(request.headers.entries());
    console.log('Request headers:', JSON.stringify(headers, null, 2));
    
    return NextResponse.json({
      success: true,
      userId: userId,
      hasAuth: !!userId,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error in auth debug:', error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
