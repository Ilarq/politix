import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // In production, return mock data since backend isn't deployed yet
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3001';
    
    const response = await fetch(`${backendUrl}/api/community/live-metrics`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error fetching community metrics:', error);
    
    // Return mock data for production deployment
    const mockData = {
      usersOnline: 42,
      activeDiscussions: 15,
      topCommenter: {
        username: 'PoliticalDebater',
        initials: 'PD',
        commentCount: 127
      }
    };
    
    return NextResponse.json(mockData);
  }
}

