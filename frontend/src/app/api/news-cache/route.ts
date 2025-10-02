import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    // For now, return mock news data since we're in production without backend APIs set up
    console.log('Serving mock news data for production deployment');
    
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
        },
        {
          id: '4',
          title: 'Healthcare Policy Reform Discussions Continue',
          description: 'Ongoing discussions about healthcare policy reform are gaining momentum in legislative circles...',
          source: { name: 'Health Policy Today' },
          url: 'https://example.com/news/4',
          publishedAt: new Date(Date.now() - 10800000).toISOString(),
          category: 'healthcare'
        },
        {
          id: '5',
          title: 'Environmental Legislation Moves Forward',
          description: 'New environmental legislation is making progress through various committees with bipartisan support...',
          source: { name: 'Environmental Report' },
          url: 'https://example.com/news/5',
          publishedAt: new Date(Date.now() - 14400000).toISOString(),
          category: 'environment'
        }
      ],
      total: 5,
      hasMore: false
    };
    
    return NextResponse.json(mockNews);
  } catch (error) {
    console.error('Error in news-cache API route:', error);
    return NextResponse.json(
      { error: 'Failed to fetch news' },
      { status: 500 }
    );
  }
}
