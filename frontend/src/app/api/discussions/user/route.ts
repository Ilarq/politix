import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    const authHeader = request.headers.get('authorization');
    
    console.log('API proxy - authHeader:', authHeader ? 'present' : 'missing');
    
    const response = await fetch(`${backendUrl}/api/discussions/user`, {
      method: 'GET',
      headers: {
        'Authorization': authHeader || '',
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch {
        errorData = { error: 'Failed to fetch discussions from backend' };
      }
      return NextResponse.json({ error: errorData.error || 'Failed to fetch discussions from backend' }, { status: response.status });
    }

    let data;
    try {
      const responseText = await response.text();
      console.log('Backend response text:', responseText);
      data = JSON.parse(responseText);
    } catch (error) {
      console.error('Error parsing JSON response:', error);
      return NextResponse.json({ error: 'Invalid response from backend' }, { status: 500 });
    }
    
    console.log('API proxy returning data:', data);
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error in API proxy for discussions:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
