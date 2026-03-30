import { NextRequest, NextResponse } from 'next/server';
import { auth, getAuth } from '@clerk/nextjs/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

export async function POST(request: NextRequest) {
  try {
    // Try multiple methods to get auth
    let userId = null;
    let authToken = request.headers.get('Authorization') || '';
    
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (e) {
      try {
        const authResult = getAuth(request);
        userId = authResult?.userId;
      } catch (e2) {
        // If no auth, return early
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }
    
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { amount, activity } = body;

    // If no auth token in header, try to get it from the request
    if (!authToken && request.headers.get('authorization')) {
      authToken = request.headers.get('authorization') || '';
    }

    // Call backend XP service
    const response = await fetch(`${BACKEND_URL}/api/xp/award`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authToken,
      },
      body: JSON.stringify({ amount, activity }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Failed to award XP' }));
      console.error('XP award error:', error);
      return NextResponse.json(error, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error awarding XP:', error);
    return NextResponse.json({ error: 'Failed to award XP' }, { status: 500 });
  }
}
