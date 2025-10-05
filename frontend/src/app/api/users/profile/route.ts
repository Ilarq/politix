import { NextRequest, NextResponse } from 'next/server';
import { useAuth } from '@clerk/nextjs';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username } = body;
    
    if (!username) {
      return NextResponse.json({ 
        error: 'Username is required' 
      }, { status: 400 });
    }

    // Validate username
    if (username.length < 3 || username.length > 20) {
      return NextResponse.json({ 
        error: 'Username must be between 3 and 20 characters' 
      }, { status: 400 });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return NextResponse.json({ 
        error: 'Username can only contain letters, numbers, and underscores' 
      }, { status: 400 });
    }

    // In a real app, you would update the user's profile in the database
    // For now, we'll just return success
    return NextResponse.json({ 
      success: true, 
      message: 'Username updated successfully',
      username 
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { username } = body;
    
    if (!username) {
      return NextResponse.json({ 
        error: 'Username is required' 
      }, { status: 400 });
    }

    // Validate username
    if (username.length < 3 || username.length > 20) {
      return NextResponse.json({ 
        error: 'Username must be between 3 and 20 characters' 
      }, { status: 400 });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return NextResponse.json({ 
        error: 'Username can only contain letters, numbers, and underscores' 
      }, { status: 400 });
    }

    // In a real app, you would update the user's profile in the database
    // For now, we'll just return success
    return NextResponse.json({ 
      success: true, 
      message: 'Username updated successfully',
      username 
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    // In a real app, you would fetch the user's profile from the database
    // For now, we'll return a default profile
    return NextResponse.json({ 
      success: true, 
      profile: {
        username: 'Anonymous',
        politicalAffiliation: 'Independent',
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

