import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { randomUUID } from 'crypto';
import crypto from 'crypto';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get user ID from Clerk authentication
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User questions GET - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available for user questions GET:', authError);
    }

    // Fetch user questions from the database
    const { data: questions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('type', 'user_question')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user questions:', error);
      return NextResponse.json({ error: 'Failed to fetch questions' }, { status: 500 });
    }

    console.log('Fetched user questions:', questions?.length || 0);

    return NextResponse.json({ 
      success: true, 
      questions: questions || []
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

    // Get user ID from Clerk authentication
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User questions POST - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available for user questions POST:', authError);
    }
    
    // If no user ID, use a temporary user ID for testing
    if (!userId) {
      const hash = crypto.createHash('md5').update(`temp-user-${Date.now()}`).digest('hex');
      userId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
      console.log('Using temporary user ID for user question:', userId);
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get user information for the author field
    let authorName = 'You'; // Default fallback
    try {
      const { user } = await auth();
      if (user) {
        // Try to get the user's preferred name
        authorName = user.username || user.firstName || user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'You';
      }
    } catch (authError) {
      console.log('Could not get user info for author name, using default');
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

    console.log('Creating user question:', newQuestion);

    // Store the question in Supabase
    const { data: savedQuestion, error } = await supabase
      .from('user_discussions')
      .insert([newQuestion])
      .select()
      .single();

    if (error) {
      console.error('Error saving user question:', error);
      return NextResponse.json({ error: 'Failed to save question' }, { status: 500 });
    }

    console.log('Successfully saved user question:', savedQuestion);

    return NextResponse.json({ 
      success: true, 
      question: savedQuestion 
    });
  } catch (error) {
    console.error('Error creating user question:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

