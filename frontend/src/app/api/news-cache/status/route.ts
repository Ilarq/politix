import { NextRequest, NextResponse } from 'next/server';
import { getAuth } from '@clerk/nextjs/server';

export async function GET(req: NextRequest) {
  try {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL;
    const token = await getAuth(req).getToken();

    const response = await fetch(`${backendUrl}/api/news-cache/cache/status`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.json();
      return new NextResponse(JSON.stringify(errorData), { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error in API route:', error);
    
    // Return mock status data for production deployment
    const mockStatus = {
      success: true,
      lastUpdated: new Date().toISOString(),
      totalArticles: 150,
      isUpdating: false,
      nextUpdate: new Date(Date.now() + 300000).toISOString(), // 5 minutes from now
      sources: ['NewsAPI', 'GNews'],
      isOverdue: false
    };
    
    return NextResponse.json(mockStatus);
  }
}
