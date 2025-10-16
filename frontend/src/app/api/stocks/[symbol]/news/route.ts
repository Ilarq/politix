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

    const changeNum = change ? parseFloat(change.toString()) : 0;
    const changePercentNum = changePercent ? parseFloat(changePercent.toString()) : 0;
    const isPositive = changeNum > 0;
    const isNegative = changeNum < 0;

    // Try to fetch real news from GNews API, but provide fallback if it fails
    const gnewsApiKey = process.env.GNEWS_API_KEY;
    let realNews: any[] = [];

    if (gnewsApiKey) {
      try {
        // Search for news about this specific stock
        const searchQuery = `${symbol} stock OR ${symbol} earnings OR ${symbol} analyst OR ${symbol} price target`;
        const gnewsUrl = `https://gnews.io/api/v4/search?q=${encodeURIComponent(searchQuery)}&lang=en&country=us&max=5&apikey=${gnewsApiKey}`;
        
        console.log(`Fetching news for ${symbol} with query: ${searchQuery}`);
        
        const response = await fetch(gnewsUrl);
        
        if (response.ok) {
          const data = await response.json();
          console.log(`Found ${data.articles?.length || 0} articles for ${symbol}`);

          // Transform GNews articles to match our format
          realNews = (data.articles || []).map((article: any, index: number) => {
            // Determine sentiment based on stock movement and article content
            let sentiment = 'neutral';
            const titleLower = article.title?.toLowerCase() || '';
            const descriptionLower = article.description?.toLowerCase() || '';
            
            if (isPositive) {
              if (titleLower.includes('surge') || titleLower.includes('rise') || titleLower.includes('gain') || 
                  titleLower.includes('beat') || titleLower.includes('strong') || titleLower.includes('upgrade')) {
                sentiment = 'positive';
              }
            } else if (isNegative) {
              if (titleLower.includes('drop') || titleLower.includes('fall') || titleLower.includes('decline') || 
                  titleLower.includes('miss') || titleLower.includes('weak') || titleLower.includes('downgrade')) {
                sentiment = 'negative';
              }
            }

            return {
              id: `news-${symbol}-${index + 1}`,
              title: article.title || `${symbol} Stock News`,
              description: article.description || `Latest news and analysis for ${symbol} stock.`,
              source: { name: article.source?.name || 'Financial News' },
              url: article.url || '#',
              publishedAt: article.publishedAt || new Date().toISOString(),
              category: 'finance',
              imageUrl: article.image || 'https://via.placeholder.com/400x200?text=Stock+News',
              sentiment
            };
          });
        } else {
          console.error(`GNews API error for ${symbol}: ${response.status} ${response.statusText}`);
        }
      } catch (error) {
        console.error(`Error fetching news for ${symbol}:`, error);
        // Continue with fallback news
      }
    } else {
      console.log(`No GNews API key found for ${symbol}, using fallback news`);
    }

    // If no real news found, provide fallback with stock movement context
    if (realNews.length === 0) {
      const changeValue = Math.abs(changeNum).toFixed(2);
      const changePercentValue = Math.abs(changePercentNum).toFixed(2);
      
      const fallbackNews = [
        {
          id: `news-${symbol}-fallback`,
          title: isPositive 
            ? `${symbol} Stock Up ${changePercentValue}% Today`
            : isNegative 
            ? `${symbol} Stock Down ${changePercentValue}% Today`
            : `${symbol} Stock Analysis`,
          description: isPositive
            ? `${symbol} stock is up ${changeValue} (${changePercentValue}%) today. Market analysts are monitoring the stock's performance and recent developments.`
            : isNegative
            ? `${symbol} stock is down ${changeValue} (${changePercentValue}%) today. Investors are watching for any company updates or market developments.`
            : `Analysis of ${symbol} stock performance and market trends.`,
          source: { name: 'Market Data' },
          url: '#',
          publishedAt: new Date().toISOString(),
          category: 'finance',
          imageUrl: 'https://via.placeholder.com/400x200?text=Stock+Analysis',
          sentiment: isPositive ? 'positive' : isNegative ? 'negative' : 'neutral'
        }
      ];
      
      return NextResponse.json(fallbackNews);
    }

    return NextResponse.json(realNews);
  } catch (error) {
    console.error('Error fetching stock news:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}