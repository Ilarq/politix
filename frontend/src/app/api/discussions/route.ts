import { NextRequest, NextResponse } from 'next/server';

// In-memory storage for discussions (in production, this would be a database)
const discussions: any[] = [];

export async function GET() {
  try {
    // Return all discussions (empty array if none exist)
    return NextResponse.json({ 
      success: true, 
      discussions 
    });
  } catch (error) {
    console.error('Error fetching discussions:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { title, content, description, type, articleId, postId } = await request.json();

    if (!title || (!content && !description)) {
      return NextResponse.json({ 
        error: 'Title and content/description are required' 
      }, { status: 400 });
    }

    // Check if discussion already exists for this article
    if (articleId) {
      const existingDiscussion = discussions.find(d => d.articleId === articleId);
      if (existingDiscussion) {
        return NextResponse.json({ 
          success: true, 
          discussion: existingDiscussion,
          message: 'Discussion already exists for this article'
        });
      }
    }

    // Create new discussion
    const newDiscussion = {
      id: `disc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      title,
      content: content || description,
      description: description || content,
      type: type || 'general',
      articleId: articleId || null,
      postId: postId || null,
      author: 'Anonymous User',
      timestamp: new Date(),
      upvotes: 0,
      downvotes: 0,
      commentCount: 0,
      topComment: null
    };

    // Store the discussion
    discussions.push(newDiscussion);

    return NextResponse.json({ 
      success: true, 
      discussion: newDiscussion 
    });
  } catch (error) {
    console.error('Error creating discussion:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
