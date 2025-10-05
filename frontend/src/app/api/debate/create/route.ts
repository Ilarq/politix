import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { articleId, title, description } = body;
    
    // Create new debate
    const debate = {
      id: `debate-${Date.now()}`,
      articleId,
      title: title || 'Debate on Article',
      description: description || 'Join the discussion',
      status: 'active',
      participants: 0,
      messages: [],
      createdAt: new Date(),
      endsAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours from now
    };

    return NextResponse.json({
      success: true,
      message: 'Debate created successfully',
      data: debate
    });
  } catch (error) {
    console.error('Error in debate creation API:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Failed to create debate' 
    }, { status: 500 });
  }
}

