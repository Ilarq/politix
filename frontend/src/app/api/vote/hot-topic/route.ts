import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Fetch real hot topic from NewsAPI
    const newsApiKey = process.env.NEWS_API_KEY;
    
    if (!newsApiKey) {
      return NextResponse.json({ 
        success: false, 
        error: 'News API key not configured' 
      }, { status: 500 });
    }

    const params = new URLSearchParams({
      q: 'politics OR government OR election OR policy',
      language: 'en',
      sortBy: 'publishedAt',
      pageSize: '1',
    });
    
    const response = await fetch(`https://newsapi.org/v2/everything?${params.toString()}`, {
      method: 'GET',
      headers: {
        'X-API-Key': newsApiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`NewsAPI error: ${response.status} ${response.statusText}`);
    }

    const newsData = await response.json();
    
    if (newsData.articles && newsData.articles.length > 0) {
      const article = newsData.articles[0];
      const hotTopic = {
        id: `hot-topic-${Date.now()}`,
        title: article.title,
        description: article.description || 'No description available',
        engagement: {
          totalVotes: 0,
          totalComments: 0,
          totalShares: 0,
          sentiment: 'neutral'
        },
        trending: true,
        createdAt: article.publishedAt,
        lastUpdated: new Date()
      };
      return NextResponse.json({ success: true, data: hotTopic });
    } else {
      return NextResponse.json({ 
        success: false, 
        error: 'No hot topics found' 
      }, { status: 404 });
    }
  } catch (error) {
    console.error('Error fetching hot topic:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch hot topic' 
    }, { status: 500 });
  }
}

