import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // In a real app, you would fetch the current user's data from the database
    // For now, we'll return a default user profile
    return NextResponse.json({ 
      success: true, 
      user: {
        id: 'anonymous-user',
        username: 'Anonymous',
        politicalAffiliation: 'Independent',
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

