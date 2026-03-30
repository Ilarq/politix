import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

export async function GET(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    const { userId } = params;

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    // Call backend to get user level
    // Note: This endpoint should be public or have appropriate auth
    const response = await fetch(`${BACKEND_URL}/api/users/${userId}/level`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      // If user doesn't exist or endpoint doesn't exist, return default level
      return NextResponse.json({ level: 1 });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    // Return default level on error
    return NextResponse.json({ level: 1 });
  }
}
