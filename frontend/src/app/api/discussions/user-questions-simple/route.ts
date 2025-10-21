import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { auth, clerkClient } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    console.log('=== POST USER QUESTIONS API DEBUG ===');
    
    const body = await request.json();
    const { title, content, username } = body;
    
    console.log('Request body:', { title, content, username });
    console.log('Username from request:', username);
    
    // Try to get user ID from Clerk authentication
    let userId = null;
    let authorName = username || 'Anonymous'; // Use username from request body first
    
    console.log('Initial authorName:', authorName);
    
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Auth result:', !!authResult, authResult?.userId);
      
      if (userId) {
        // Get user info from Clerk
        const clerkUser = await clerkClient.users.getUser(userId);
        authorName = clerkUser.username || 
                    clerkUser.firstName || 
                    clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    username || 
                    'Anonymous';
        console.log('Authenticated user:', userId, 'Author name:', authorName);
      }
    } catch (authError) {
      console.log('Auth error, using username from request:', username);
      // Keep the username from request body if auth fails
      authorName = username || 'Anonymous';
    }
    
    console.log('Final authorName before saving:', authorName);


    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    // If no user ID, use a fallback for anonymous users
    if (!userId) {
      // Generate a fallback user ID for anonymous users
      userId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      // Use the username from request body if available, otherwise Anonymous
      authorName = username || 'Anonymous';
      console.log('No authenticated user, using fallback ID:', userId, 'with author:', authorName);
    }


    // Create new user question in the database
    const newQuestion = {
      id: randomUUID(),
      title,
      content,
      author: authorName,
      user_id: userId,
      type: 'user_question',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    console.log('Saving question to database:', {
      title: newQuestion.title,
      author: newQuestion.author,
      user_id: newQuestion.user_id
    });


    const { data, error } = await supabase
      .from('user_discussions')
      .insert([newQuestion])
      .select()
      .single();

    if (error) {
      console.error('Error saving user question:', error);
      return NextResponse.json({ 
        error: 'Failed to save user question',
        details: error.message 
      }, { status: 500 });
    }


    return NextResponse.json({ 
      success: true, 
      question: data 
    });

  } catch (error) {
    console.error('Error in user questions API:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    console.log('=== GET USER QUESTIONS API DEBUG ===');
    
    // Try to get user ID from Clerk authentication, but don't fail if not available
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Auth result:', !!authResult, authResult?.userId);
    } catch (authError) {
      console.log('Auth error in GET:', authError);
    }
    
    console.log('User ID for GET:', userId);
    
    const { data: questions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('type', 'user_question')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user questions:', error);
      return NextResponse.json({ 
        error: 'Failed to fetch user questions',
        details: error.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      questions: questions || [] 
    });

  } catch (error) {
    console.error('Error in user questions GET:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
