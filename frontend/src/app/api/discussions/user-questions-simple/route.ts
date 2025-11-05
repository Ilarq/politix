import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { auth, clerkClient } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    
    const body = await request.json();
    const { title, content, username } = body;
    
    
    // Try to get user ID from Clerk authentication
    let userId = null;
    let authorName = username || 'Anonymous'; // Use username from request body first
    
    
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      
      if (userId) {
        // Get user info from Clerk
        const clerkUser = await clerkClient.users.getUser(userId);
        authorName = clerkUser.username || 
                    clerkUser.firstName || 
                    clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    username || 
                    'Anonymous';
      }
    } catch (authError) {
      // Keep the username from request body if auth fails
      authorName = username || 'Anonymous';
    }
    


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

    const { data, error } = await supabase
      .from('user_discussions')
      .insert([newQuestion])
      .select()
      .single();

    if (error) {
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
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    
    // Try to get user ID from Clerk authentication, but don't fail if not available
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
    }
    
    
    const { data: questions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('type', 'user_question')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ 
        error: 'Failed to fetch user questions',
        details: error.message 
      }, { status: 500 });
    }

    // Fetch user information for each question to get correct author names and political affiliation
    const questionsWithUserInfo = await Promise.all(
      (questions || []).map(async (question) => {
        try {
          // Skip Clerk lookup for temporary users (they start with 'temp-user')
          if (question.user_id && question.user_id.startsWith('temp-user')) {
            // Check if stored author has affiliation
            const storedAuthor = question.author || 'Anonymous';
            return {
              ...question,
              author: storedAuthor
            };
          }

          // Try to get user info from Clerk for real users
          if (question.user_id) {
            const clerkUser = await clerkClient.users.getUser(question.user_id);
            const authorName = clerkUser.username || 
                             clerkUser.firstName || 
                             clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                             'Anonymous';
            
            // Try to get political affiliation from Clerk public metadata or user preferences
            let politicalAffiliation = null;
            try {
              // Check Clerk public metadata
              if (clerkUser.publicMetadata?.politicalAffiliation) {
                politicalAffiliation = clerkUser.publicMetadata.politicalAffiliation as string;
              } else {
                // Fallback to user_preferences table in Supabase
                const { data: preferences } = await supabase
                  .from('user_preferences')
                  .select('political_affiliation')
                  .eq('user_id', question.user_id)
                  .single();
                
                if (preferences?.political_affiliation) {
                  politicalAffiliation = preferences.political_affiliation;
                }
              }
            } catch (prefError) {
              // Silently fail - affiliation will be null
            }
            
            // Format author with affiliation if available
            const authorWithAffiliation = politicalAffiliation && 
                                          politicalAffiliation !== 'Not Affiliated' && 
                                          politicalAffiliation !== 'none'
              ? `${authorName}|${politicalAffiliation}`
              : authorName;
            
            return {
              ...question,
              author: authorWithAffiliation
            };
          }
          
          // If no user_id, check if stored author has affiliation
          const storedAuthor = question.author || 'Anonymous';
          return {
            ...question,
            author: storedAuthor
          };
        } catch (error) {
          // If Clerk can't find the user, use stored author or Anonymous
          const storedAuthor = question.author || 'Anonymous';
          return {
            ...question,
            author: storedAuthor
          };
        }
      })
    );

    return NextResponse.json({ 
      success: true, 
      questions: questionsWithUserInfo || [] 
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
