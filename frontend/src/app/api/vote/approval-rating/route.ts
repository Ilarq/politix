import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Return mock approval rating data
    const mockApprovalData = {
      approve: 47,
      disapprove: 53,
      totalVotes: 1247,
      lastUpdated: new Date().toISOString()
    };
    
    return NextResponse.json(mockApprovalData);
  } catch (error) {
    console.error('Error in approval rating API route:', error);
    return NextResponse.json(
      { error: 'Failed to fetch approval rating' },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    // Mock voting response
    const mockResponse = {
      success: true,
      message: 'Vote recorded successfully',
      newTotals: {
        approve: 48,
        disapprove: 52,
        totalVotes: 1248
      }
    };
    
    return NextResponse.json(mockResponse);
  } catch (error) {
    console.error('Error in approval rating vote API route:', error);
    return NextResponse.json(
      { error: 'Failed to record vote' },
      { status: 500 }
    );
  }
}
