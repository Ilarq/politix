import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Return mock data for production deployment
    const mockData = {
      usersOnline: Math.floor(Math.random() * 50) + 20, // Random between 20-70
      activeDiscussions: Math.floor(Math.random() * 20) + 10, // Random between 10-30
      topCommenter: {
        username: 'PoliticalDebater',
        initials: 'PD',
        commentCount: Math.floor(Math.random() * 100) + 50 // Random between 50-150
      }
    };
    
    return NextResponse.json(mockData);
  } catch (error) {
    console.error('Error in community metrics API route:', error);
    return NextResponse.json(
      { error: 'Failed to fetch community metrics' },
      { status: 500 }
    );
  }
}

