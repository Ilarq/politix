import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // For now, just proxy to the main news API
    const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'https://politix-eta.vercel.app'}/api/news`);
    const data = await response.json();
    
    return NextResponse.json({
      success: true,
      data: {
        articles: data.articles || [],
        status: data.status || 'ok',
        totalResults: data.totalResults || data.articles?.length || 0,
        source: data.source || 'GNews API',
        cached: data.cached || false
      },
      lastUpdated: new Date().toISOString(),
      totalArticles: data.articles?.length || 0,
      isUpdating: false,
      nextUpdate: new Date(Date.now() + 7 * 60 * 1000).toISOString(), // 7 minutes from now
      sources: data.source ? [data.source] : ['GNews API'],
      isOverdue: false
    });
  } catch (error) {
    console.error('Error in news cache API:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to fetch cached news' 
    }, { status: 500 });
  }
}

