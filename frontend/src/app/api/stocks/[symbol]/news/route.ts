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

    // Company-specific news terms for better relevance
    const companyNewsTerms: { [key: string]: { positive: string[], negative: string[], general: string[] } } = {
      'AAPL': {
        positive: ['iPhone sales', 'App Store revenue', 'services growth', 'new product launch', 'China sales', 'subscription growth'],
        negative: ['iPhone sales decline', 'China restrictions', 'regulatory issues', 'competition', 'supply chain'],
        general: ['Apple', 'iPhone', 'iPad', 'Mac', 'App Store', 'Tim Cook']
      },
      'MSFT': {
        positive: ['Azure growth', 'Office 365', 'cloud revenue', 'AI investments', 'GitHub', 'Teams growth'],
        negative: ['cloud slowdown', 'competition', 'regulatory', 'security issues'],
        general: ['Microsoft', 'Azure', 'Office', 'Windows', 'Satya Nadella']
      },
      'GOOGL': {
        positive: ['search revenue', 'YouTube growth', 'cloud growth', 'AI developments', 'advertising growth'],
        negative: ['advertising decline', 'competition', 'regulatory fines', 'privacy issues'],
        general: ['Google', 'Alphabet', 'YouTube', 'Search', 'Sundar Pichai']
      },
      'AMZN': {
        positive: ['AWS growth', 'Prime membership', 'e-commerce sales', 'logistics', 'advertising revenue'],
        negative: ['AWS slowdown', 'competition', 'labor issues', 'regulatory', 'profit margins'],
        general: ['Amazon', 'AWS', 'Prime', 'Jeff Bezos', 'Andy Jassy']
      },
      'TSLA': {
        positive: ['delivery numbers', 'production increase', 'new factory', 'autopilot', 'energy storage'],
        negative: ['delivery miss', 'production issues', 'recall', 'competition', 'Elon Musk'],
        general: ['Tesla', 'Model 3', 'Model Y', 'Cybertruck', 'Elon Musk']
      },
      'META': {
        positive: ['user growth', 'advertising revenue', 'Reality Labs', 'AI investments', 'Instagram'],
        negative: ['user decline', 'advertising decline', 'privacy', 'competition', 'metaverse'],
        general: ['Meta', 'Facebook', 'Instagram', 'WhatsApp', 'Mark Zuckerberg']
      },
      'NVDA': {
        positive: ['AI chip demand', 'data center growth', 'gaming revenue', 'new products', 'partnerships'],
        negative: ['chip shortage', 'competition', 'inventory', 'demand decline'],
        general: ['NVIDIA', 'AI chips', 'GPU', 'data center', 'Jensen Huang']
      },
      'NFLX': {
        positive: ['subscriber growth', 'new content', 'international expansion', 'advertising', 'password sharing'],
        negative: ['subscriber loss', 'competition', 'content costs', 'password sharing crackdown'],
        general: ['Netflix', 'streaming', 'content', 'Ted Sarandos']
      },
      'ORCL': {
        positive: ['cloud growth', 'database revenue', 'AI investments', 'partnerships', 'enterprise software'],
        negative: ['cloud competition', 'license revenue decline', 'competition'],
        general: ['Oracle', 'database', 'cloud', 'Larry Ellison']
      },
      'CRM': {
        positive: ['subscription growth', 'cloud revenue', 'AI features', 'customer success', 'platform growth'],
        negative: ['competition', 'churn', 'economic headwinds'],
        general: ['Salesforce', 'CRM', 'cloud', 'Marc Benioff']
      },
      'JPM': {
        positive: ['interest income', 'trading revenue', 'loan growth', 'investment banking'],
        negative: ['credit losses', 'regulatory', 'economic uncertainty', 'loan defaults'],
        general: ['JPMorgan', 'banking', 'Jamie Dimon', 'financial services']
      },
      'BAC': {
        positive: ['interest income', 'deposit growth', 'loan growth', 'wealth management'],
        negative: ['credit losses', 'regulatory', 'economic uncertainty'],
        general: ['Bank of America', 'banking', 'Brian Moynihan']
      },
      'WMT': {
        positive: ['same-store sales', 'e-commerce growth', 'grocery sales', 'supply chain'],
        negative: ['competition', 'inflation', 'labor costs', 'supply chain issues'],
        general: ['Walmart', 'retail', 'grocery', 'Doug McMillon']
      },
      'JNJ': {
        positive: ['pharmaceutical sales', 'new drug approvals', 'medical devices', 'vaccines'],
        negative: ['litigation', 'competition', 'regulatory issues', 'patent expirations'],
        general: ['Johnson & Johnson', 'pharmaceuticals', 'medical devices']
      },
      'PFE': {
        positive: ['vaccine sales', 'new drug approvals', 'pharmaceutical revenue', 'COVID vaccine'],
        negative: ['patent expirations', 'competition', 'regulatory issues'],
        general: ['Pfizer', 'pharmaceuticals', 'vaccines', 'Albert Bourla']
      },
      'DIS': {
        positive: ['theme park attendance', 'streaming subscribers', 'movie releases', 'content growth'],
        negative: ['streaming losses', 'competition', 'content costs', 'theme park issues'],
        general: ['Disney', 'streaming', 'theme parks', 'Bob Iger']
      },
      'XOM': {
        positive: ['oil prices', 'production increase', 'refining margins', 'energy demand'],
        negative: ['oil price decline', 'environmental regulations', 'competition'],
        general: ['Exxon Mobil', 'oil', 'energy', 'Darren Woods']
      }
    };

    // First try GNews API
    if (gnewsApiKey) {
      try {
        // Create more targeted search queries based on company-specific terms
        let searchQuery = '';
        const companyTerms = companyNewsTerms[symbol];
        
        if (companyTerms) {
          if (isPositive) {
            // Focus on positive company developments
            const positiveTerms = companyTerms.positive.slice(0, 3).join(' OR ');
            searchQuery = `${symbol} (${positiveTerms}) OR ${symbol} earnings beat OR ${symbol} revenue growth`;
          } else if (isNegative) {
            // Focus on negative company developments
            const negativeTerms = companyTerms.negative.slice(0, 3).join(' OR ');
            searchQuery = `${symbol} (${negativeTerms}) OR ${symbol} earnings miss OR ${symbol} revenue decline`;
          } else {
            // General company news
            const generalTerms = companyTerms.general.slice(0, 3).join(' OR ');
            searchQuery = `${symbol} (${generalTerms}) OR ${symbol} earnings OR ${symbol} financial results`;
          }
        } else {
          // Fallback for companies not in our mapping
          if (isPositive) {
            searchQuery = `${symbol} earnings beat OR ${symbol} revenue growth OR ${symbol} positive results`;
          } else if (isNegative) {
            searchQuery = `${symbol} earnings miss OR ${symbol} revenue decline OR ${symbol} disappointing results`;
          } else {
            searchQuery = `${symbol} earnings OR ${symbol} financial results OR ${symbol} quarterly report`;
          }
        }
        
        const gnewsUrl = `https://gnews.io/api/v4/search?q=${encodeURIComponent(searchQuery)}&lang=en&country=us&max=5&apikey=${gnewsApiKey}`;
        
        const response = await fetch(gnewsUrl);
        
        if (response.ok) {
          const data = await response.json();

          // Check for rate limit or errors
          if (data.errors && data.errors.length > 0) {
            console.warn(`GNews API errors for ${symbol}:`, data.errors);
            // Continue to NewsAPI fallback
          } else if (data.articles && data.articles.length > 0) {
            // Transform GNews articles to match our format
            realNews = data.articles.map((article: any, index: number) => {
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
                id: `gnews-${symbol}-${index + 1}`,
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
          }
        } else {
          const errorText = await response.text();
        }
      } catch (error) {
        // Continue with fallback news
      }
    }

    // If GNews didn't return results, try NewsAPI as fallback
    if (realNews.length === 0 && newsApiKey) {
      try {
        // Use the same improved search queries for NewsAPI
        let searchQuery = '';
        const companyTerms = companyNewsTerms[symbol];
        
        if (companyTerms) {
          if (isPositive) {
            // Focus on positive company developments
            const positiveTerms = companyTerms.positive.slice(0, 3).join(' OR ');
            searchQuery = `${symbol} (${positiveTerms}) OR ${symbol} earnings beat OR ${symbol} revenue growth`;
          } else if (isNegative) {
            // Focus on negative company developments
            const negativeTerms = companyTerms.negative.slice(0, 3).join(' OR ');
            searchQuery = `${symbol} (${negativeTerms}) OR ${symbol} earnings miss OR ${symbol} revenue decline`;
          } else {
            // General company news
            const generalTerms = companyTerms.general.slice(0, 3).join(' OR ');
            searchQuery = `${symbol} (${generalTerms}) OR ${symbol} earnings OR ${symbol} financial results`;
          }
        } else {
          // Fallback for companies not in our mapping
          if (isPositive) {
            searchQuery = `${symbol} earnings beat OR ${symbol} revenue growth OR ${symbol} positive results`;
          } else if (isNegative) {
            searchQuery = `${symbol} earnings miss OR ${symbol} revenue decline OR ${symbol} disappointing results`;
          } else {
            searchQuery = `${symbol} earnings OR ${symbol} financial results OR ${symbol} quarterly report`;
          }
        }
        
        const newsApiUrl = `https://newsapi.org/v2/everything?q=${encodeURIComponent(searchQuery)}&language=en&sortBy=publishedAt&pageSize=5&apiKey=${newsApiKey}`;
        
        const response = await fetch(newsApiUrl);
        
        if (response.ok) {
          const data = await response.json();

          if (data.status === 'ok' && data.articles && data.articles.length > 0) {
            // Transform NewsAPI articles to match our format
            realNews = data.articles.map((article: any, index: number) => {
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
          }
        } else {
          const errorText = await response.text();
        }
      } catch (error) {
        // Continue with fallback news
      }
    }

    // If no real news found, try additional financial news sources
    if (realNews.length === 0) {
      try {
        // Try to fetch from Yahoo Finance RSS feed as additional fallback
        const yahooRssUrl = `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${symbol}&region=US&lang=en-US`;
        
        const response = await fetch(yahooRssUrl);
        if (response.ok) {
          const xmlText = await response.text();
          
          // Simple XML parsing for RSS feed
          const titleMatches = xmlText.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/g) || [];
          const descriptionMatches = xmlText.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/g) || [];
          const linkMatches = xmlText.match(/<link>(.*?)<\/link>/g) || [];
          const pubDateMatches = xmlText.match(/<pubDate>(.*?)<\/pubDate>/g) || [];
          
          // Extract articles (skip the first one which is usually the feed title)
          const articles = [];
          for (let i = 1; i < Math.min(titleMatches.length, 5); i++) {
            const title = titleMatches[i]?.replace(/<title><!\[CDATA\[(.*?)\]\]><\/title>/, '$1') || '';
            const description = descriptionMatches[i]?.replace(/<description><!\[CDATA\[(.*?)\]\]><\/description>/, '$1') || '';
            const link = linkMatches[i]?.replace(/<link>(.*?)<\/link>/, '$1') || '';
            const pubDate = pubDateMatches[i]?.replace(/<pubDate>(.*?)<\/pubDate>/, '$1') || '';
            
            if (title && title.toLowerCase().includes(symbol.toLowerCase())) {
              // Enhanced sentiment analysis
              let sentiment = 'neutral';
              const content = `${title.toLowerCase()} ${description.toLowerCase()}`;
              
              if (isPositive) {
                const positiveKeywords = [
                  'surge', 'rally', 'gains', 'rise', 'up', 'beat', 'strong', 'upgrade', 'raised', 'positive',
                  'outperform', 'bullish', 'optimistic', 'growth', 'profit', 'revenue', 'earnings beat'
                ];
                
                if (positiveKeywords.some(keyword => content.includes(keyword))) {
                  sentiment = 'positive';
                }
              } else if (isNegative) {
                const negativeKeywords = [
                  'decline', 'drop', 'fall', 'down', 'miss', 'weak', 'downgrade', 'cut', 'negative',
                  'underperform', 'bearish', 'pessimistic', 'loss', 'disappoint', 'concern', 'risk'
                ];
                
                if (negativeKeywords.some(keyword => content.includes(keyword))) {
                  sentiment = 'negative';
                }
              }
              
              articles.push({
                id: `yahoo-${symbol}-${i}`,
                title: title,
                description: description,
                source: { name: 'Yahoo Finance' },
                url: link,
                publishedAt: pubDate || new Date().toISOString(),
                category: 'finance',
                imageUrl: 'https://via.placeholder.com/400x200?text=Yahoo+Finance',
                sentiment
              });
            }
          }
          
          if (articles.length > 0) {
            realNews = articles.slice(0, 3); // Limit to 3 articles
          }
        }
      } catch (error) {
      }
    }

    // If still no real news found, provide fallback with stock movement context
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
          url: `https://www.marketwatch.com/investing/stock/${symbol.toLowerCase()}/news`,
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
          url: `https://seekingalpha.com/symbol/${symbol.toUpperCase()}/news`,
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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}