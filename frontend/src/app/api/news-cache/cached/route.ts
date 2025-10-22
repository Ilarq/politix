import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Connect to the comprehensive backend news cache system
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    const response = await fetch(`${backendUrl}/api/news-cache/cached?limit=50`, {
      headers: {
        'Content-Type': 'application/json',
      },
      // Add timeout to prevent hanging
      signal: AbortSignal.timeout(10000)
    });
    
    if (!response.ok) {
      console.error(`Backend news cache error: ${response.status} ${response.statusText}`);
      // Fallback to old system if backend is unavailable
      const fallbackResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'https://politix-eta.vercel.app'}/api/news`);
      const fallbackData = await fallbackResponse.json();
      
      return NextResponse.json({
        success: true,
        data: {
          articles: fallbackData.articles || [],
          status: fallbackData.status || 'ok',
          totalResults: fallbackData.totalResults || fallbackData.articles?.length || 0,
          source: fallbackData.source || 'GNews API (Fallback)',
          cached: fallbackData.cached || false
        },
        lastUpdated: new Date().toISOString(),
        totalArticles: fallbackData.articles?.length || 0,
        isUpdating: false,
        nextUpdate: new Date(Date.now() + 7 * 60 * 1000).toISOString(),
        sources: fallbackData.source ? [fallbackData.source] : ['GNews API (Fallback)'],
        isOverdue: false,
        fallback: true
      });
    }
    
    const data = await response.json();
    
    return NextResponse.json({
      success: true,
      data: {
        articles: data.data?.articles || [],
        status: data.data?.status || 'ok',
        totalResults: data.data?.pagination?.total || data.data?.articles?.length || 0,
        source: 'Comprehensive News Cache',
        cached: true
      },
      lastUpdated: new Date().toISOString(),
      totalArticles: data.data?.pagination?.total || data.data?.articles?.length || 0,
      isUpdating: false,
      nextUpdate: new Date(Date.now() + 7 * 60 * 1000).toISOString(), // 7 minutes from now
      sources: ['NewsAPI.org', 'GNews API', 'RSS Feeds (CNN, BBC, Politico, Reuters, NPR, Euronews, France 24, Arts Journal, etc.)'],
      isOverdue: false
    });
  } catch (error) {
    console.error('Error in news cache API:', error);
    
    // Fallback to old system on any error
    try {
      const fallbackResponse = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'https://politix-eta.vercel.app'}/api/news`);
      const fallbackData = await fallbackResponse.json();
      
      return NextResponse.json({
        success: true,
        data: {
          articles: fallbackData.articles || [],
          status: fallbackData.status || 'ok',
          totalResults: fallbackData.totalResults || fallbackData.articles?.length || 0,
          source: fallbackData.source || 'GNews API (Fallback)',
          cached: fallbackData.cached || false
        },
        lastUpdated: new Date().toISOString(),
        totalArticles: fallbackData.articles?.length || 0,
        isUpdating: false,
        nextUpdate: new Date(Date.now() + 7 * 60 * 1000).toISOString(),
        sources: fallbackData.source ? [fallbackData.source] : ['GNews API (Fallback)'],
        isOverdue: false,
        fallback: true,
        error: 'Backend cache unavailable, using fallback'
      });
    } catch (fallbackError) {
      console.error('Fallback also failed:', fallbackError);
      return NextResponse.json({ 
        success: false, 
        error: 'Failed to fetch news from all sources' 
      }, { status: 500 });
    }
  }
}

