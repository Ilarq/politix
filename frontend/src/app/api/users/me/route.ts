import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { userId } = await auth();
    
    console.log('Users/me API called, userId:', userId);
    
    if (!userId) {
      console.log('Users/me API: No userId found, returning 401');
      return NextResponse.json({ 
        success: false,
        error: 'Not authenticated' 
      }, { status: 401 });
    }

    // In a real app, you would fetch the current user's data from the database
    // For now, we'll return a default user profile with the Clerk user ID
    const userData = {
      success: true, 
      user: {
        id: userId,
        username: 'Anonymous', // This will be overridden by the frontend using Clerk data
        politicalAffiliation: 'Independent',
        createdAt: new Date().toISOString()
      }
    };
    
    console.log('Users/me API: Returning user data:', userData);
    return NextResponse.json(userData);
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

