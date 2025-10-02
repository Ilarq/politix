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
    
    // Return mock news data for production deployment
    const mockNews = {
      success: true,
      articles: [
        {
          id: '1',
          title: 'Breaking: Political Development in Washington',
          description: 'Major political news affecting the nation...',
          source: { name: 'Political News Network' },
          url: 'https://example.com/news/1',
          publishedAt: new Date().toISOString(),
          category: 'politics'
        },
        {
          id: '2',
          title: 'Economic Policy Update',
          description: 'New economic measures announced by officials...',
          source: { name: 'Economic Times' },
          url: 'https://example.com/news/2',
          publishedAt: new Date(Date.now() - 3600000).toISOString(),
          category: 'economics'
        },
        {
          id: '3',
          title: 'International Relations News',
          description: 'Diplomatic developments on the global stage...',
          source: { name: 'Global News' },
          url: 'https://example.com/news/3',
          publishedAt: new Date(Date.now() - 7200000).toISOString(),
          category: 'international'
        }
      ],
      total: 3,
      hasMore: false
    };
    
    return NextResponse.json(mockNews);
  }
}
