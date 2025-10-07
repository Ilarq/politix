import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach');
    }
    
    // If no user ID, return empty discussions for now
    if (!userId) {
      return NextResponse.json({
        success: true,
        discussions: [],
        message: 'No user authentication available'
      });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Fetch user-specific discussions from Supabase (using discussions table with user_id filter)
    const { data: discussions, error } = await supabase
      .from('discussions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user discussions:', error);
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      discussions: discussions || []
    });
  } catch (error) {
    console.error('Error fetching user discussions:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach');
    }
    
    // If no user ID, use a temporary user ID for testing
    if (!userId) {
      userId = 'temp-user-' + Date.now();
      console.log('Using temporary user ID:', userId);
    }

    const body = await request.json();
    const { title, content, articleId, type } = body;
    
    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Check if discussion already exists for this user and article
    if (articleId) {
      const { data: existingDiscussion } = await supabase
        .from('discussions')
        .select('*')
        .eq('user_id', userId)
        .eq('article_id', articleId)
        .single();

      if (existingDiscussion) {
        return NextResponse.json({ 
          success: true, 
          discussion: existingDiscussion,
          message: 'Discussion already exists for this article'
        });
      }
    }

    // Create new user-specific discussion
    const newDiscussion = {
      id: `user-disc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      user_id: userId,
      title,
      content,
      article_id: articleId || null,
      type: type || 'general',
      author: 'You',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    // Store the discussion in Supabase
    const { data: savedDiscussion, error } = await supabase
      .from('discussions')
      .insert([newDiscussion])
      .select()
      .single();

    if (error) {
      console.error('Error saving user discussion:', error);
      return NextResponse.json({ error: 'Failed to save discussion' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      discussion: savedDiscussion 
    });
  } catch (error) {
    console.error('Error creating user discussion:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach');
    }
    
    // If no user ID, use a temporary user ID for testing
    if (!userId) {
      userId = 'temp-user-' + Date.now();
      console.log('Using temporary user ID:', userId);
    }

    const body = await request.json();
    const { articleId } = body;
    
    if (!articleId) {
      return NextResponse.json({ 
        error: 'Article ID is required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Delete the user-specific discussion from Supabase
    const { error } = await supabase
      .from('discussions')
      .delete()
      .eq('user_id', userId)
      .eq('article_id', articleId);

    if (error) {
      console.error('Error deleting user discussion:', error);
      return NextResponse.json({ error: 'Failed to delete discussion' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Discussion deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting user discussion:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
