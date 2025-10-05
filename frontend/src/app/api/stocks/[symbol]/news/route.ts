import { NextRequest, NextResponse } from 'next/server';

export async function GET(
  request: NextRequest,
  { params }: { params: { symbol: string } }
) {
  try {
    const { symbol } = params;
    const { searchParams } = new URL(request.url);
    const change = searchParams.get('change');
    const changePercent = searchParams.get('changePercent');

    // Mock news data for the stock
    const mockNews = [
      {
        id: `news-${symbol}-1`,
        title: `${symbol} Stock Analysis: Market Trends and Future Outlook`,
        description: `Comprehensive analysis of ${symbol} stock performance, including recent market movements and expert predictions.`,
        source: { name: 'Financial Times' },
        url: `https://example.com/news/${symbol}-analysis`,
        publishedAt: new Date().toISOString(),
        category: 'finance',
        imageUrl: 'https://via.placeholder.com/400x200?text=Stock+News'
      },
      {
        id: `news-${symbol}-2`,
        title: `${symbol} Earnings Report: Q4 Results Exceed Expectations`,
        description: `The company's latest quarterly earnings report shows strong performance with revenue growth of 15% year-over-year.`,
        source: { name: 'MarketWatch' },
        url: `https://example.com/news/${symbol}-earnings`,
        publishedAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
        category: 'finance',
        imageUrl: 'https://via.placeholder.com/400x200?text=Earnings+Report'
      },
      {
        id: `news-${symbol}-3`,
        title: `Analyst Upgrades ${symbol} Target Price Following Strong Performance`,
        description: `Multiple analysts have raised their price targets for ${symbol} following the company's recent strategic initiatives.`,
        source: { name: 'Reuters' },
        url: `https://example.com/news/${symbol}-upgrade`,
        publishedAt: new Date(Date.now() - 7200000).toISOString(), // 2 hours ago
        category: 'finance',
        imageUrl: 'https://via.placeholder.com/400x200?text=Analyst+Upgrade'
      }
    ];

    // Add performance context if provided
    const performanceContext = {
      symbol,
      change: change ? parseFloat(change) : null,
      changePercent: changePercent ? parseFloat(changePercent) : null,
      timestamp: new Date().toISOString()
    };

    return NextResponse.json({
      success: true,
      articles: mockNews,
      performanceContext,
      total: mockNews.length,
      hasMore: false
    });
  } catch (error) {
    console.error('Error fetching stock news:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

