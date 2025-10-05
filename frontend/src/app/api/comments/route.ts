import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { content, articleId, parentId } = await request.json();

    if (!content || !articleId) {
      return NextResponse.json({ 
        error: 'Content and articleId are required' 
      }, { status: 400 });
    }

    // Create new comment
    const newComment = {
      id: `comment-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      content,
      articleId,
      parentId: parentId || null,
      author: 'Anonymous User',
      timestamp: new Date(),
      upvotes: 0,
      downvotes: 0,
      replies: []
    };

    return NextResponse.json({ 
      success: true, 
      comment: newComment 
    });
  } catch (error) {
    console.error('Error creating comment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

