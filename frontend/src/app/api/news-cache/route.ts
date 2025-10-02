import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category');
    const limit = searchParams.get('limit') || '20';
    const offset = searchParams.get('offset') || '0';

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    
    // Build query parameters
    const params = new URLSearchParams({
      limit,
      offset
    });
    
    if (category) {
      params.append('category', category);
    }

    const response = await fetch(`${backendUrl}/api/news-cache/cached?${params}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Backend responded with status: ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching cached news:', error);
    return NextResponse.json(
      { error: 'Failed to fetch cached news', success: false },
      { status: 500 }
    );
  }
}
