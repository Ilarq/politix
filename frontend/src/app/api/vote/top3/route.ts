import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Return mock top 3 articles data
    const mockTop3 = [
      {
        id: '1',
        title: 'Breaking: Major Political Development in Washington',
        description: 'Significant political developments are shaping policy discussions across the nation...',
        source: { name: 'Political News Network' },
        url: 'https://example.com/news/1',
        publishedAt: new Date().toISOString(),
        upvotes: 127,
        downvotes: 23
      },
      {
        id: '2',
        title: 'Economic Policy Update: New Measures Announced',
        description: 'Economic officials announce new measures aimed at addressing current market conditions...',
        source: { name: 'Economic Times' },
        url: 'https://example.com/news/2',
        publishedAt: new Date(Date.now() - 3600000).toISOString(),
        upvotes: 98,
        downvotes: 15
      },
      {
        id: '3',
        title: 'International Relations: Diplomatic Progress',
        description: 'Diplomatic developments on the global stage show promising signs...',
        source: { name: 'Global News' },
        url: 'https://example.com/news/3',
        publishedAt: new Date(Date.now() - 7200000).toISOString(),
        upvotes: 84,
        downvotes: 12
      }
    ];
    
    return NextResponse.json(mockTop3);
  } catch (error) {
    console.error('Error in top3 vote API route:', error);
    return NextResponse.json(
      { error: 'Failed to fetch top 3 articles' },
      { status: 500 }
    );
  }
}
