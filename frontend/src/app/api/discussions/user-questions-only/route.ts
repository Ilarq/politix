import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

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
          // Skip Clerk lookup for temporary users (they start with 'temp-user')
          if (question.user_id && question.user_id.startsWith('temp-user')) {
            return {
              ...question,
              author: question.author || 'Anonymous'
            };
          }

          // Try to get user info from Clerk for real users
          if (question.user_id) {
            const clerkUser = await clerkClient.users.getUser(question.user_id);
            const authorName = clerkUser.username || 
                             clerkUser.firstName || 
                             clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                             'Anonymous';
            
            return {
              ...question,
              author: authorName  // Always use the Clerk username, not the database value
            };
          }
          
          // If no user_id, keep the existing author
          return {
            ...question,
            author: question.author || 'Anonymous'
          };
        } catch (error) {
          console.log(`Could not fetch user info for ${question.user_id}:`, error);
          // If Clerk can't find the user, use Anonymous instead of the database value
          return {
            ...question,
            author: 'Anonymous'
          };
        }
      })
    );

    // Map database fields to frontend expected fields
    const formattedQuestions = questionsWithUserInfo.map(question => ({
      ...question,
      createdAt: question.created_at,
      updatedAt: question.updated_at
    }));

    return NextResponse.json({
      success: true,
      questions: formattedQuestions
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (error) {
    console.error('Error in user questions only API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    // Get user ID from Clerk authentication, but allow fallback for existing posts
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User Questions DELETE - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available for user questions DELETE:', authError);
      // Don't immediately fail - we'll check if the user can delete by author name
    }

    // If no Clerk auth, we'll need to verify ownership by author name
    if (!userId) {
      console.log('No Clerk auth available, will verify by author name');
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

    // First, get the question to verify ownership
    const { data: question, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', questionId)
      .single();

    if (fetchError || !question) {
      console.error('Error fetching question for deletion:', fetchError);
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    // Verify ownership - either by user_id match or by author name
    let canDelete = false;
    
    console.log('=== DELETE AUTHORIZATION DEBUG ===');
    console.log('Question data:', {
      id: question.id,
      user_id: question.user_id,
      author: question.author,
      title: question.title
    });
    console.log('Current user ID:', userId);
    console.log('Request body:', body);
    console.log('Question ID from request:', questionId);
    
    if (userId) {
      // Check if user_id matches (for new posts with Clerk IDs)
      canDelete = question.user_id === userId;
      console.log('Level 1 - user_id match:', { 
        questionUserId: question.user_id, 
        currentUserId: userId, 
        match: canDelete 
      });
    }
    
    if (!canDelete && userId) {
      // Try to get user info from Clerk to match by author name
      try {
        console.log('Level 2 - Attempting to get Clerk user info for:', userId);
        const clerkUser = await clerkClient.users.getUser(userId);
        const authorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0];
        
        console.log('Clerk user info:', {
          username: clerkUser.username,
          firstName: clerkUser.firstName,
          email: clerkUser.emailAddresses?.[0]?.emailAddress,
          derivedAuthorName: authorName,
          allEmails: clerkUser.emailAddresses?.map(e => e.emailAddress),
          fullUserObject: JSON.stringify(clerkUser, null, 2)
        });
        
        // Check multiple possible author name matches
        const possibleAuthorNames = [
          clerkUser.username,
          clerkUser.firstName,
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0],
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0]?.toLowerCase()
        ].filter(Boolean); // Remove null/undefined values
        
        canDelete = possibleAuthorNames.some(name => 
          question.author && name && question.author.toLowerCase() === name.toLowerCase()
        );
        
        console.log('Level 2 - author name match:', { 
          questionAuthor: question.author, 
          possibleAuthorNames,
          match: canDelete,
          detailedComparison: possibleAuthorNames.map(name => ({
            name,
            questionAuthor: question.author,
            match: question.author && name && question.author.toLowerCase() === name.toLowerCase()
          }))
        });
      } catch (clerkError) {
        console.log('Level 2 - Could not get Clerk user info:', clerkError);
        // If we can't get Clerk user info, we can't verify ownership
        canDelete = false;
      }
    }

    // Additional fallback: if we have a userId but can't match by user_id or author name,
    // and the question has a custom user_id format, allow deletion if author matches
    if (!canDelete && userId && question.user_id && question.user_id.startsWith('user-') && !question.user_id.startsWith('user_')) {
      console.log('Level 3 - Custom user_id fallback triggered');
      // This is a custom user_id format, try to get user info again
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        const possibleAuthorNames = [
          clerkUser.username,
          clerkUser.firstName,
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0],
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0]?.toLowerCase()
        ].filter(Boolean); // Remove null/undefined values
        
        canDelete = possibleAuthorNames.some(name => 
          question.author && name && question.author.toLowerCase() === name.toLowerCase()
        );
        
        console.log('Level 3 - Fallback author name match for custom user_id:', { 
          questionAuthor: question.author, 
          possibleAuthorNames,
          questionUserId: question.user_id,
          match: canDelete 
        });
      } catch (clerkError) {
        console.log('Level 3 - Could not get Clerk user info in fallback:', clerkError);
      }
    }
    
    // Final fallback: if still not authorized, try a more permissive check
    if (!canDelete && userId && question.author) {
      console.log('Level 4 - Final fallback authorization check');
      // Try to get any possible match from Clerk user data
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        const allPossibleNames = [
          clerkUser.username,
          clerkUser.firstName,
          clerkUser.lastName,
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0],
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0]?.toLowerCase(),
          // Try without any special characters
          clerkUser.username?.replace(/[^a-zA-Z0-9]/g, ''),
          clerkUser.firstName?.replace(/[^a-zA-Z0-9]/g, ''),
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0]?.replace(/[^a-zA-Z0-9]/g, '')
        ].filter(Boolean);
        
        console.log('Level 4 - All possible names:', allPossibleNames);
        
        canDelete = allPossibleNames.some(name => 
          question.author && name && question.author.toLowerCase() === name.toLowerCase()
        );
        
        console.log('Level 4 - Final fallback result:', { 
          questionAuthor: question.author,
          allPossibleNames,
          match: canDelete
        });
      } catch (clerkError) {
        console.log('Level 4 - Could not get Clerk user info in final fallback:', clerkError);
      }
    }
    
    console.log('Final authorization result:', { canDelete });
    console.log('=== END DELETE AUTHORIZATION DEBUG ===');

    if (!canDelete) {
      console.log('User not authorized to delete this question');
      return NextResponse.json({ error: 'Not authorized to delete this question' }, { status: 403 });
    }

    // PERMANENTLY DELETE the user question from Supabase
    const { error } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', questionId);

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
