import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser, getAuth, verifyToken } from '@clerk/nextjs/server';
import { randomUUID } from 'crypto';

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
    } catch (authError) {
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
      questions: formattedQuestions || []
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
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
    let isAuthenticated = false;
    let userInfo = null;
    
    try {
      // First, try to extract user info from Authorization header
      const authHeader = request.headers.get('authorization');
      
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        
        try {
          // Try to verify the token and get user info
          const verifiedToken = await verifyToken(token, { 
            secretKey: process.env.CLERK_SECRET_KEY,
            issuer: process.env.NEXT_PUBLIC_CLERK_DOMAIN || 'https://clerk.debatepolitix.com'
          });
          if (verifiedToken && verifiedToken.sub) {
            userId = verifiedToken.sub;
            isAuthenticated = true;
            
            // Get user details from Clerk
            try {
              userInfo = await clerkClient.users.getUser(userId);
                username: userInfo.username, 
                firstName: userInfo.firstName,
                email: userInfo.emailAddresses?.[0]?.emailAddress 
              });
            } catch (userError) {
            }
          }
        } catch (tokenError) {
        }
      }
      
      // Fallback to middleware-based auth if token approach fails
      if (!isAuthenticated) {
        try {
          // Try getAuth first (works better with middleware)
          const { userId: authUserId } = getAuth(request);
          if (authUserId) {
            userId = authUserId;
            isAuthenticated = true;
          } else {
            // Fallback to currentUser
            const user = await currentUser();
            if (user) {
              userId = user.id;
              isAuthenticated = true;
              userInfo = user;
            } else {
              // Final fallback to auth()
              const authResult = await auth();
              userId = authResult?.userId;
              isAuthenticated = !!userId;
            }
          }
        } catch (authError) {
        }
      }
      
      // If still not authenticated, generate temporary user ID
      if (!isAuthenticated) {
        userId = `temp-user-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
        isAuthenticated = false;
      }
      
    } catch (error) {
      // Generate a temporary user ID for unauthenticated users
      userId = `temp-user-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      isAuthenticated = false;
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID required' }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get user information for the author field
    let authorName = 'Anonymous'; // Default fallback
    try {
      if (isAuthenticated && userId && userInfo) {
        // Use the user info we already retrieved
        authorName = userInfo.username || 
                    userInfo.firstName || 
                    userInfo.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    'Anonymous';
      } else if (isAuthenticated && userId) {
        // Try to get user info from Clerk client using the userId we already have
        try {
          const clerkUser = await clerkClient.users.getUser(userId);
          authorName = clerkUser.username || 
                      clerkUser.firstName || 
                      clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                      'Anonymous';
        } catch (clerkError) {
          // Fallback to currentUser
          try {
            const user = await currentUser();
            if (user) {
              authorName = user.username || 
                          user.firstName || 
                          user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                          'Anonymous';
            } else {
              authorName = 'Anonymous';
            }
          } catch (currentUserError) {
            authorName = 'Anonymous';
          }
        }
      } else {
        authorName = 'Anonymous';
      }
    } catch (authError) {
      // Use Anonymous for unauthenticated users
      authorName = 'Anonymous';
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


    return NextResponse.json({ 
      success: true, 
      question: savedQuestion 
    });
  } catch (error) {
    console.error('Error creating user question:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

