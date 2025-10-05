import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    console.log('Users/me API called');
    
    // Since the frontend is already loading username from Clerk,
    // we'll just return a default user profile for political affiliation
    const userData = {
      success: true, 
      user: {
        id: 'default-user',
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

