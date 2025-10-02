import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Return mock news data
    const mockNews = {
      success: true,
      articles: [
        {
          id: '1',
          title: 'Breaking: Major Political Development in Washington',
          description: 'Significant political developments are shaping policy discussions across the nation as lawmakers debate key legislation...',
          source: { name: 'Political News Network' },
          url: 'https://example.com/news/1',
          publishedAt: new Date().toISOString(),
          category: 'politics'
        },
        {
          id: '2',
          title: 'Economic Policy Update: New Measures Announced',
          description: 'Economic officials announce new measures aimed at addressing current market conditions and supporting growth...',
          source: { name: 'Economic Times' },
          url: 'https://example.com/news/2',
          publishedAt: new Date(Date.now() - 3600000).toISOString(),
          category: 'economics'
        },
        {
          id: '3',
          title: 'International Relations: Diplomatic Progress',
          description: 'Diplomatic developments on the global stage show promising signs of international cooperation...',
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
  } catch (error) {
    console.error('Error in news API route:', error);
    return NextResponse.json(
      { error: 'Failed to fetch news' },
      { status: 500 }
    );
  }
}
