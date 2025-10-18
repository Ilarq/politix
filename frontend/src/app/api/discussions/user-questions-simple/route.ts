import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { auth, clerkClient } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    console.log('=== SIMPLE USER QUESTIONS API ===');
    
    // Try to get user ID from Clerk authentication
    let userId = null;
    let authorName = 'Anonymous';
    
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Clerk auth result:', { userId, hasUserId: !!userId });
      
      if (userId) {
        // Get user info from Clerk
        const clerkUser = await clerkClient.users.getUser(userId);
        authorName = clerkUser.username || 
                    clerkUser.firstName || 
                    clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    'Anonymous';
      }
    } catch (authError) {
      console.log('Clerk auth not available:', authError);
    }
    
    const body = await request.json();
    const { title, content, username } = body;

    console.log('Request body:', { title, content, username });

    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    // If no user ID, return authentication error
    if (!userId) {
      console.log('POST API - No authentication found, rejecting request');
      return NextResponse.json({ 
        error: 'Authentication required for this operation' 
      }, { status: 401 });
    }

    console.log('Using author name:', authorName);
    console.log('Using user ID:', userId);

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

    console.log('Creating user question:', newQuestion);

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

    console.log('Successfully saved user question:', data);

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

export async function GET() {
  try {
    console.log('=== SIMPLE USER QUESTIONS GET ===');
    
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

    console.log('Found questions:', questions?.length || 0);

    // Map database fields to frontend expected fields
    const formattedQuestions = (questions || []).map(question => ({
      ...question,
      createdAt: question.created_at,
      updatedAt: question.updated_at
    }));

    return NextResponse.json({ 
      success: true, 
      questions: formattedQuestions 
    });

  } catch (error) {
    console.error('Error in user questions GET API:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
