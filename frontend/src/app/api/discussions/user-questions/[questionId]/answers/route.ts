import { NextRequest, NextResponse } from 'next/server';

// In-memory storage for answers
let answers: Record<string, any[]> = {};

export async function GET(
  request: NextRequest,
  { params }: { params: { questionId: string } }
) {
  try {
    const { questionId } = params;
    
    // Get answers for this question
    const questionAnswers = answers[questionId] || [];
    
    return NextResponse.json({ 
      success: true, 
      answers: questionAnswers 
    });
  } catch (error) {
    console.error('Error fetching answers:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { questionId: string } }
) {
  try {
    const { questionId } = params;
    const body = await request.json();
    const { content, userId } = body;
    
    if (!content) {
      return NextResponse.json({ 
        error: 'Content is required' 
      }, { status: 400 });
    }

    // Initialize answers array for this question if not exists
    if (!answers[questionId]) {
      answers[questionId] = [];
    }

    // Create new answer
    const newAnswer = {
      id: `answer-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      questionId,
      content,
      user: {
        username: 'Anonymous User',
        politicalAffiliation: 'Independent'
      },
      createdAt: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      userId: userId // Store userId for voting
    };

    // Add answer to storage
    answers[questionId].unshift(newAnswer);

    return NextResponse.json({ 
      success: true, 
      answer: newAnswer 
    });
  } catch (error) {
    console.error('Error creating answer:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

