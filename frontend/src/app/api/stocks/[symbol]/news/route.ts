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

    // Generate dynamic news based on stock performance
    const isPositive = change && parseFloat(change) > 0;
    const isNegative = change && parseFloat(change) < 0;
    const changeValue = change ? Math.abs(parseFloat(change)).toFixed(2) : '0.00';
    const changePercentValue = changePercent ? Math.abs(parseFloat(changePercent)).toFixed(2) : '0.00';

    const mockNews = [
      {
        id: `news-${symbol}-1`,
        title: isPositive 
          ? `${symbol} Surges ${changePercentValue}% on Strong Market Performance`
          : isNegative 
          ? `${symbol} Drops ${changePercentValue}% Amid Market Concerns`
          : `${symbol} Stock Analysis: Market Trends and Future Outlook`,
        description: isPositive
          ? `${symbol} stock is up ${changeValue} (${changePercentValue}%) today, driven by strong market sentiment and positive investor outlook. Analysts are optimistic about the company's recent performance.`
          : isNegative
          ? `${symbol} stock is down ${changeValue} (${changePercentValue}%) today, reflecting market concerns and investor caution. The decline may be attributed to broader market conditions.`
          : `Comprehensive analysis of ${symbol} stock performance, including recent market movements and expert predictions.`,
        source: { name: 'Financial Times' },
        url: `https://example.com/news/${symbol}-analysis`,
        publishedAt: new Date().toISOString(),
        category: 'finance',
        imageUrl: 'https://via.placeholder.com/400x200?text=Stock+News',
        sentiment: isPositive ? 'positive' : isNegative ? 'negative' : 'neutral'
      },
      {
        id: `news-${symbol}-2`,
        title: isPositive
          ? `${symbol} Earnings Beat Expectations, Driving Stock Higher`
          : isNegative
          ? `${symbol} Earnings Miss Expectations, Stock Under Pressure`
          : `${symbol} Earnings Report: Q4 Results Analysis`,
        description: isPositive
          ? `The company's latest quarterly earnings report shows strong performance with revenue growth exceeding expectations. This positive development is contributing to today's stock gains.`
          : isNegative
          ? `The company's latest quarterly earnings report fell short of analyst expectations, which may be contributing to today's stock decline.`
          : `The company's latest quarterly earnings report shows mixed performance with revenue growth of 15% year-over-year.`,
        source: { name: 'MarketWatch' },
        url: `https://example.com/news/${symbol}-earnings`,
        publishedAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
        category: 'finance',
        imageUrl: 'https://via.placeholder.com/400x200?text=Earnings+Report',
        sentiment: isPositive ? 'positive' : isNegative ? 'negative' : 'neutral'
      },
      {
        id: `news-${symbol}-3`,
        title: isPositive
          ? `Analysts Raise ${symbol} Price Targets Following Strong Performance`
          : isNegative
          ? `Analysts Lower ${symbol} Price Targets Amid Market Volatility`
          : `Analyst Coverage: ${symbol} Price Target Updates`,
        description: isPositive
          ? `Multiple analysts have raised their price targets for ${symbol} following the company's recent strategic initiatives and strong market performance.`
          : isNegative
          ? `Several analysts have adjusted their price targets for ${symbol} downward, citing market volatility and recent performance concerns.`
          : `Multiple analysts have updated their price targets for ${symbol} following the company's recent strategic initiatives.`,
        source: { name: 'Reuters' },
        url: `https://example.com/news/${symbol}-upgrade`,
        publishedAt: new Date(Date.now() - 7200000).toISOString(), // 2 hours ago
        category: 'finance',
        imageUrl: 'https://via.placeholder.com/400x200?text=Analyst+Upgrade',
        sentiment: isPositive ? 'positive' : isNegative ? 'negative' : 'neutral'
      },
      {
        id: `news-${symbol}-4`,
        title: isPositive
          ? `${symbol} Benefits from Sector-Wide Rally`
          : isNegative
          ? `${symbol} Impacted by Sector-Wide Selloff`
          : `${symbol} Sector Analysis: Market Trends`,
        description: isPositive
          ? `${symbol} is riding the wave of a broader sector rally, with investors showing increased confidence in the industry's growth prospects.`
          : isNegative
          ? `${symbol} is being affected by a broader sector selloff, as investors show caution towards the industry's near-term outlook.`
          : `Analysis of ${symbol}'s sector performance and how broader market trends are influencing the stock's movement.`,
        source: { name: 'Bloomberg' },
        url: `https://example.com/news/${symbol}-sector`,
        publishedAt: new Date(Date.now() - 10800000).toISOString(), // 3 hours ago
        category: 'finance',
        imageUrl: 'https://via.placeholder.com/400x200?text=Sector+Analysis',
        sentiment: isPositive ? 'positive' : isNegative ? 'negative' : 'neutral'
      }
    ];

    // Add performance context if provided
    const performanceContext = {
      symbol,
      change: change ? parseFloat(change) : null,
      changePercent: changePercent ? parseFloat(changePercent) : null,
      timestamp: new Date().toISOString()
    };

    // Return the articles array directly to match frontend expectations
    return NextResponse.json(mockNews);
  } catch (error) {
    console.error('Error fetching stock news:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

