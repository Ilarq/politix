import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Return mock status data for production deployment
    const mockStatus = {
      success: true,
      lastUpdated: new Date(Date.now() - 120000).toISOString(), // 2 minutes ago
      totalArticles: 5,
      isUpdating: false,
      nextUpdate: new Date(Date.now() + 300000).toISOString(), // 5 minutes from now
      sources: ['Mock News API'],
      isOverdue: false
    };
    
    return NextResponse.json(mockStatus);
  } catch (error) {
    console.error('Error in news-cache status API route:', error);
    return NextResponse.json(
      { error: 'Failed to fetch news status' },
      { status: 500 }
    );
  }
}
