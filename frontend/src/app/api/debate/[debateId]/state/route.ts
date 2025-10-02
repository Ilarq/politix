import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { debateId: string } }
) {
  try {
    const { debateId } = params;
    
    // Get the authorization token from the request
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'No authorization header' }, { status: 401 });
    }

    // Get the user ID from the request headers
    const userId = request.headers.get('x-user-id') || '';

    // Forward the request to the backend
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    const response = await fetch(`${backendUrl}/api/debate/${debateId}/state`, {
      method: 'GET',
      headers: {
        'Authorization': authHeader,
        'x-user-id': userId,
      },
    });

    const data = await response.json();
    
    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error in get debate state API route:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


