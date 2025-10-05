import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { type, targetId, reason, description } = await request.json();

    if (!type || !targetId || !reason) {
      return NextResponse.json({ 
        error: 'Type, targetId, and reason are required' 
      }, { status: 400 });
    }

    console.log(`Received report: ${type} for ${targetId}, reason: ${reason}`);

    // In a real application, you would save the report to a database here.
    // For now, we'll just return a success response.

    const reportId = `report-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

    return NextResponse.json({ 
      success: true, 
      message: 'Report submitted successfully.',
      reportId,
      type,
      targetId,
      reason
    });
  } catch (error) {
    console.error('Error submitting report:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

