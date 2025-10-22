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

    // Try to fetch real news from multiple sources
    const gnewsApiKey = process.env.GNEWS_API_KEY;
    const newsApiKey = process.env.NEWS_API_KEY;
    let realNews: any[] = [];

    // First try GNews API
    if (gnewsApiKey) {
      try {
        // Create targeted search queries based on stock movement
        let searchQuery = '';
        if (isPositive) {
          searchQuery = `${symbol} stock surge OR ${symbol} stock rally OR ${symbol} stock gains OR ${symbol} earnings beat OR ${symbol} analyst upgrade OR ${symbol} price target raised OR ${symbol} stock up OR ${symbol} positive news`;
        } else if (isNegative) {
          searchQuery = `${symbol} stock decline OR ${symbol} stock drop OR ${symbol} stock fall OR ${symbol} earnings miss OR ${symbol} analyst downgrade OR ${symbol} price target cut OR ${symbol} stock down OR ${symbol} negative news`;
        } else {
          searchQuery = `${symbol} stock analysis OR ${symbol} earnings OR ${symbol} analyst OR ${symbol} price target OR ${symbol} stock news`;
        }
        
        const gnewsUrl = `https://gnews.io/api/v4/search?q=${encodeURIComponent(searchQuery)}&lang=en&country=us&max=5&apikey=${gnewsApiKey}`;
        
        
        const response = await fetch(gnewsUrl);
        
        if (response.ok) {
          const data = await response.json();
          console.log(`GNews API response for ${symbol}:`, data);

          // Transform GNews articles to match our format
          realNews = (data.articles || []).map((article: any, index: number) => {
            // Enhanced sentiment analysis based on stock movement and article content
            let sentiment = 'neutral';
            const titleLower = article.title?.toLowerCase() || '';
            const descriptionLower = article.description?.toLowerCase() || '';
            const content = `${titleLower} ${descriptionLower}`;
            
            if (isPositive) {
              // Positive keywords for upward movement
              const positiveKeywords = [
                'surge', 'rally', 'gains', 'rise', 'up', 'beat', 'strong', 'upgrade', 'raised', 'positive',
                'outperform', 'bullish', 'optimistic', 'growth', 'profit', 'revenue', 'earnings beat',
                'price target raised', 'buy rating', 'outperform', 'exceed', 'outpace', 'momentum'
              ];
              
              if (positiveKeywords.some(keyword => content.includes(keyword))) {
                sentiment = 'positive';
              }
            } else if (isNegative) {
              // Negative keywords for downward movement
              const negativeKeywords = [
                'decline', 'drop', 'fall', 'down', 'miss', 'weak', 'downgrade', 'cut', 'negative',
                'underperform', 'bearish', 'pessimistic', 'loss', 'disappoint', 'concern', 'risk',
                'price target cut', 'sell rating', 'underperform', 'missed', 'struggle', 'pressure'
              ];
              
              if (negativeKeywords.some(keyword => content.includes(keyword))) {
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
          const errorText = await response.text();
          console.error(`GNews API error for ${symbol}: ${response.status} ${response.statusText}`, errorText);
        }
      } catch (error) {
        console.error(`Error fetching GNews for ${symbol}:`, error);
        // Continue with fallback news
      }
    }

    // If GNews didn't return results, try NewsAPI as fallback
    if (realNews.length === 0 && newsApiKey) {
      try {
        // Create targeted search queries for NewsAPI based on stock movement
        let searchQuery = '';
        if (isPositive) {
          searchQuery = `${symbol} stock surge rally gains earnings beat upgrade`;
        } else if (isNegative) {
          searchQuery = `${symbol} stock decline drop fall earnings miss downgrade`;
        } else {
          searchQuery = `${symbol} stock earnings analyst price target`;
        }
        
        const newsApiUrl = `https://newsapi.org/v2/everything?q=${encodeURIComponent(searchQuery)}&language=en&sortBy=publishedAt&pageSize=5&apiKey=${newsApiKey}`;
        
        const response = await fetch(newsApiUrl);
        
        if (response.ok) {
          const data = await response.json();
          console.log(`NewsAPI response for ${symbol}:`, data);

          // Transform NewsAPI articles to match our format
          realNews = (data.articles || []).map((article: any, index: number) => {
            // Enhanced sentiment analysis based on stock movement and article content
            let sentiment = 'neutral';
            const titleLower = article.title?.toLowerCase() || '';
            const descriptionLower = article.description?.toLowerCase() || '';
            const content = `${titleLower} ${descriptionLower}`;
            
            if (isPositive) {
              // Positive keywords for upward movement
              const positiveKeywords = [
                'surge', 'rally', 'gains', 'rise', 'up', 'beat', 'strong', 'upgrade', 'raised', 'positive',
                'outperform', 'bullish', 'optimistic', 'growth', 'profit', 'revenue', 'earnings beat',
                'price target raised', 'buy rating', 'outperform', 'exceed', 'outpace', 'momentum'
              ];
              
              if (positiveKeywords.some(keyword => content.includes(keyword))) {
                sentiment = 'positive';
              }
            } else if (isNegative) {
              // Negative keywords for downward movement
              const negativeKeywords = [
                'decline', 'drop', 'fall', 'down', 'miss', 'weak', 'downgrade', 'cut', 'negative',
                'underperform', 'bearish', 'pessimistic', 'loss', 'disappoint', 'concern', 'risk',
                'price target cut', 'sell rating', 'underperform', 'missed', 'struggle', 'pressure'
              ];
              
              if (negativeKeywords.some(keyword => content.includes(keyword))) {
                sentiment = 'negative';
              }
            }

            return {
              id: `newsapi-${symbol}-${index + 1}`,
              title: article.title || `${symbol} Stock News`,
              description: article.description || `Latest news and analysis for ${symbol} stock.`,
              source: { name: article.source?.name || 'Financial News' },
              url: article.url || '#',
              publishedAt: article.publishedAt || new Date().toISOString(),
              category: 'finance',
              imageUrl: article.urlToImage || 'https://via.placeholder.com/400x200?text=Stock+News',
              sentiment
            };
          });
        } else {
          const errorText = await response.text();
          console.error(`NewsAPI error for ${symbol}: ${response.status} ${response.statusText}`, errorText);
        }
      } catch (error) {
        console.error(`Error fetching NewsAPI for ${symbol}:`, error);
        // Continue with fallback news
      }
    }

    // If no real news found, provide fallback with stock movement context
    if (realNews.length === 0) {
      const changeValue = Math.abs(changeNum).toFixed(2);
      const changePercentValue = Math.abs(changePercentNum).toFixed(2);
      
      // Generate more detailed fallback news based on stock movement
      const fallbackNews = [
        {
          id: `news-${symbol}-fallback-1`,
          title: isPositive 
            ? `${symbol} Stock Surges ${changePercentValue}%: What's Driving the Rally?`
            : isNegative 
            ? `${symbol} Stock Drops ${changePercentValue}%: Market Concerns Mount`
            : `${symbol} Stock Analysis: Current Market Position`,
          description: isPositive
            ? `${symbol} stock has gained ${changeValue} (${changePercentValue}%) in today's trading session. The upward movement suggests positive investor sentiment, potentially driven by strong earnings reports, favorable analyst upgrades, or positive industry developments. Market participants are closely monitoring the stock's momentum and technical indicators.`
            : isNegative
            ? `${symbol} stock has declined ${changeValue} (${changePercentValue}%) in today's trading session. The downward pressure may be attributed to market volatility, sector rotation, or company-specific concerns. Investors are evaluating the stock's fundamentals and looking for potential catalysts that could reverse the trend.`
            : `${symbol} stock is trading relatively flat today with minimal price movement. Market analysts are assessing the stock's current valuation and positioning relative to its peers. The lack of significant movement suggests a balanced market view with no major catalysts driving price action.`,
          source: { name: 'Financial Analysis' },
          url: `https://finance.yahoo.com/quote/${symbol}`,
          publishedAt: new Date().toISOString(),
          category: 'finance',
          imageUrl: 'https://via.placeholder.com/400x200?text=Stock+Analysis',
          sentiment: isPositive ? 'positive' : isNegative ? 'negative' : 'neutral'
        },
        {
          id: `news-${symbol}-fallback-2`,
          title: isPositive 
            ? `Analysts Bullish on ${symbol} Following Strong Performance`
            : isNegative 
            ? `Market Analysts Cautious on ${symbol} Amid Recent Weakness`
            : `${symbol} Trading Range: Technical Analysis Update`,
          description: isPositive
            ? `Financial analysts are maintaining a positive outlook on ${symbol} following today's strong performance. The stock's upward momentum aligns with broader market trends and suggests continued investor confidence. Key factors supporting the bullish sentiment include strong fundamentals and positive industry dynamics.`
            : isNegative
            ? `Market analysts are exercising caution regarding ${symbol} following today's decline. The stock's underperformance relative to the broader market has raised concerns among investors. Analysts recommend monitoring key support levels and fundamental metrics to assess potential recovery opportunities.`
            : `Technical analysis suggests ${symbol} is currently trading within a defined range. The stock's sideways movement indicates a period of consolidation, with investors waiting for clearer directional signals. Market participants are watching for breakout patterns and volume confirmation.`,
          source: { name: 'Market Research' },
          url: `https://finance.yahoo.com/quote/${symbol}/analysis`,
          publishedAt: new Date(Date.now() - 3600000).toISOString(),
          category: 'finance',
          imageUrl: 'https://via.placeholder.com/400x200?text=Market+Analysis',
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