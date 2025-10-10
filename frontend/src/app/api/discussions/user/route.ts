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
      console.log('Discussions API GET - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no user ID, return empty discussions for now
    if (!userId) {
      console.log('Discussions API GET - No user ID, returning empty discussions');
      return NextResponse.json({
        success: true,
        discussions: [],
        message: 'No user authentication available'
      });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Discussions API GET - Fetching discussions for userId:', userId);

    // Fetch discussions from Supabase filtered by user_id
    const { data: discussions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user discussions:', error);
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }

    console.log('Discussions API GET - Found discussions:', discussions?.length || 0, discussions);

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
      console.log('Discussions API POST - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no user ID, use a temporary user ID for testing
    if (!userId) {
      // Generate a proper UUID format for temporary user
      const crypto = require('crypto');
      const hash = crypto.createHash('md5').update(`temp-user-${Date.now()}`).digest('hex');
      userId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
      console.log('Using temporary user ID:', userId);
    }

    const body = await request.json();
    const { title, content, articleId, type } = body;
    
    console.log('Discussions API POST - Request body:', { title, content, articleId, type, userId });
    
    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Check if discussion already exists for this article
    if (articleId) {
      console.log('Checking for existing discussion with articleId:', articleId, 'userId:', userId);
      const { data: existingDiscussion, error: checkError } = await supabase
        .from('user_discussions')
        .select('*')
        .eq('article_id', articleId)
        .eq('user_id', userId)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('Error checking for existing discussion:', checkError);
      }

      if (existingDiscussion) {
        console.log('Discussion already exists, returning existing:', existingDiscussion);
        return NextResponse.json({ 
          success: true, 
          discussion: existingDiscussion,
          message: 'Discussion already exists for this article'
        });
      }
    }

    // Get user information for the author field
    let authorName = 'You'; // Default fallback
    try {
      const { user } = await auth();
      if (user) {
        // Try to get the user's preferred name
        authorName = user.firstName || user.username || user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'You';
      }
    } catch (authError) {
      console.log('Could not get user info for author name, using default');
    }

    // Create new discussion with user-specific fields
    const newDiscussion = {
      title,
      content,
      author: authorName,
      user_id: userId,
      article_id: articleId || null,
      type: type || 'user'
    };

    console.log('Creating new discussion:', newDiscussion);

    // Store the discussion in Supabase
    const { data: savedDiscussion, error } = await supabase
      .from('user_discussions')
      .insert([newDiscussion])
      .select()
      .single();

    if (error) {
      console.error('Error saving user discussion:', error);
      return NextResponse.json({ error: 'Failed to save discussion' }, { status: 500 });
    }

    console.log('Successfully saved discussion:', savedDiscussion);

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
    const { discussionId } = body;
    
    if (!discussionId) {
      return NextResponse.json({ 
        error: 'Discussion ID is required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Delete the discussion from Supabase (filtered by user_id and discussion ID)
    const { error } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', discussionId)
      .eq('user_id', userId);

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