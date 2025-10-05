import { NextRequest, NextResponse } from 'next/server';

// In-memory storage for user discussions
let userDiscussions: any[] = [];

export async function GET(request: NextRequest) {
  try {
    // In a real app, you would fetch user discussions from the database
    // For now, we'll return empty array wrapped in an object for consistency
    return NextResponse.json({
      success: true,
      discussions: userDiscussions
    });
  } catch (error) {
    console.error('Error fetching user discussions:', error);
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

    // Create new user discussion
    const newDiscussion = {
      id: `user-disc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      title,
      content,
      author: 'Anonymous User',
      createdAt: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      commentCount: 0,
      topComment: null
    };

    // Store the discussion
    userDiscussions.push(newDiscussion);

    return NextResponse.json({ 
      success: true, 
      discussion: newDiscussion 
    });
  } catch (error) {
    console.error('Error creating user discussion:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
