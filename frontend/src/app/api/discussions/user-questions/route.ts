import { NextRequest, NextResponse } from 'next/server';

// In-memory storage for user questions
let userQuestions: any[] = [];

export async function GET(request: NextRequest) {
  try {
    // In a real app, you would fetch user questions from the database
    // For now, we'll return empty array
    return NextResponse.json({ 
      success: true, 
      questions: userQuestions 
    });
  } catch (error) {
    console.error('Error fetching user questions:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { title, content } = body;
    
    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    // Create new user question
    const newQuestion = {
      id: `user-q-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      title,
      content,
      user: {
        username: 'Anonymous User',
        politicalAffiliation: 'Independent'
      },
      createdAt: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      answerCount: 0
    };

    // Store the question
    userQuestions.push(newQuestion);

    return NextResponse.json({ 
      success: true, 
      question: newQuestion 
    });
  } catch (error) {
    console.error('Error creating user question:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

