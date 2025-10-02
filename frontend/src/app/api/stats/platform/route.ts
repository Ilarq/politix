import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Return mock platform statistics
    const mockStats = {
      activeUsers: Math.floor(Math.random() * 100) + 50, // Random between 50-150
      totalDiscussions: Math.floor(Math.random() * 500) + 200, // Random between 200-700
      totalComments: Math.floor(Math.random() * 2000) + 1000, // Random between 1000-3000
      totalVotes: Math.floor(Math.random() * 5000) + 2000, // Random between 2000-7000
      totalDebates: Math.floor(Math.random() * 50) + 25, // Random between 25-75
      recentActivity: {
        newUsers: Math.floor(Math.random() * 20) + 5, // Random between 5-25
        newComments: Math.floor(Math.random() * 100) + 50, // Random between 50-150
        newVotes: Math.floor(Math.random() * 200) + 100 // Random between 100-300
      },
      topUsers: [
        { 
          username: 'PoliticalDebater', 
          totalActivity: Math.floor(Math.random() * 200) + 100 
        },
        { 
          username: 'NewsAnalyst', 
          totalActivity: Math.floor(Math.random() * 150) + 80 
        },
        { 
          username: 'PolicyExpert', 
          totalActivity: Math.floor(Math.random() * 120) + 60 
        }
      ],
      politicalDistribution: [
        { affiliation: 'Democrat', count: Math.floor(Math.random() * 100) + 50 },
        { affiliation: 'Republican', count: Math.floor(Math.random() * 100) + 50 },
        { affiliation: 'Independent', count: Math.floor(Math.random() * 50) + 25 },
        { affiliation: 'Other', count: Math.floor(Math.random() * 30) + 10 }
      ]
    };
    
    return NextResponse.json(mockStats);
  } catch (error) {
    console.error('Error in platform stats API route:', error);
    return NextResponse.json(
      { error: 'Failed to fetch platform statistics' },
      { status: 500 }
    );
  }
}
