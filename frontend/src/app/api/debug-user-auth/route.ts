import { NextRequest, NextResponse } from 'next/server';
import { auth, clerkClient } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    console.log('=== DEBUG USER AUTH API ===');
    
    // Get user ID from Clerk authentication
    const authResult = await auth();
    const userId = authResult?.userId;
    
    console.log('Auth result:', { userId, hasUserId: !!userId });
    
    if (!userId) {
      return NextResponse.json({ 
        error: 'No authenticated user',
        authResult: authResult
      }, { status: 401 });
    }

    // Get detailed user info from Clerk
    const clerkUser = await clerkClient.users.getUser(userId);
    
    const userInfo = {
      id: clerkUser.id,
      username: clerkUser.username,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      emailAddresses: clerkUser.emailAddresses?.map(e => ({
        emailAddress: e.emailAddress,
        id: e.id
      })),
      createdAt: clerkUser.createdAt,
      updatedAt: clerkUser.updatedAt,
      lastSignInAt: clerkUser.lastSignInAt,
      // Get all possible name variations
      possibleNames: [
        clerkUser.username,
        clerkUser.firstName,
        clerkUser.lastName,
        clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0],
        clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0]?.toLowerCase(),
        // Try without any special characters
        clerkUser.username?.replace(/[^a-zA-Z0-9]/g, ''),
        clerkUser.firstName?.replace(/[^a-zA-Z0-9]/g, ''),
        clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0]?.replace(/[^a-zA-Z0-9]/g, '')
      ].filter(Boolean)
    };
    
    console.log('User info:', userInfo);
    
    return NextResponse.json({
      success: true,
      user: userInfo,
      debug: {
        timestamp: new Date().toISOString(),
        userId,
        possibleNames: userInfo.possibleNames
      }
    });
    
  } catch (error) {
    console.error('Debug user auth error:', error);
    return NextResponse.json({ 
      error: 'Failed to get user info',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
