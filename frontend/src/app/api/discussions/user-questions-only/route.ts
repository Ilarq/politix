import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    // Try to get user ID from Clerk authentication, but don't require it for viewing discussions
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User Questions Only API - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available for user questions only API:', authError);
      // Continue without authentication - allow anonymous viewing
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Fetch ALL user questions (type = 'user_question' OR no article_id) - visible to everyone
    const { data: questions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .or('type.eq.user_question,and(article_id.is.null,type.neq.user)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching user questions only:', error);
      return NextResponse.json({ error: 'Failed to fetch questions' }, { status: 500 });
    }

    console.log('User Questions Only API - Found questions:', questions?.length || 0);

    // Fetch user information for each question to get correct author names
    const questionsWithUserInfo = await Promise.all(
      (questions || []).map(async (question) => {
        try {
          // Try to get user info from Clerk
          const clerkUser = await clerkClient.users.getUser(question.user_id);
          const authorName = clerkUser.username || 
                           clerkUser.firstName || 
                           clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                           'Anonymous';
          
          return {
            ...question,
            author: authorName
          };
        } catch (error) {
          console.log(`Could not fetch user info for ${question.user_id}:`, error);
          // Keep the original author field if we can't fetch user info
          return question;
        }
      })
    );

    return NextResponse.json({
      success: true,
      questions: questionsWithUserInfo
    });
  } catch (error) {
    console.error('Error in user questions only API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Get user ID from Clerk authentication
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User Questions DELETE - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available for user questions DELETE:', authError);
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User authentication required' }, { status: 401 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    const body = await request.json();
    const { questionId } = body;
    
    console.log('User Questions DELETE - Request body:', { questionId, userId });
    
    if (!questionId) {
      return NextResponse.json({ 
        error: 'Question ID is required' 
      }, { status: 400 });
    }

    // PERMANENTLY DELETE the user question from Supabase
    const { error } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', questionId)
      .eq('user_id', userId);

    console.log('User Questions DELETE - Delete result:', { error });

    if (error) {
      console.error('Error deleting user question:', error);
      return NextResponse.json({ error: 'Failed to delete question' }, { status: 500 });
    }

    console.log('User Questions DELETE - Successfully deleted question:', questionId);

    return NextResponse.json({ 
      success: true, 
      message: 'Question deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting user question:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
