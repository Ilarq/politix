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
      return NextResponse.json({ error: 'Failed to fetch questions' }, { status: 500 });
    }


    // Fetch user information for each question to get correct author names and political affiliation
    const questionsWithUserInfo = await Promise.all(
      (questions || []).map(async (question) => {
        try {
          // Skip Clerk lookup for temporary users (they start with 'temp-user')
          if (question.user_id && question.user_id.startsWith('temp-user')) {
            // Check if stored author has affiliation
            const storedAuthor = question.author || 'Anonymous';
            if (storedAuthor.includes('|')) {
              return {
                ...question,
                author: storedAuthor
              };
            }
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
            issuer: `https://${process.env.NEXT_PUBLIC_CLERK_DOMAIN}` || 'https://clerk.debatepolitix.com'
          });
          if (verifiedToken && verifiedToken.sub) {
            userId = verifiedToken.sub;
            isAuthenticated = true;
            
            // Get user details from Clerk
            try {
              userInfo = await clerkClient.users.getUser(userId);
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

    // Get user information for the author field and political affiliation
    let authorName = 'Anonymous'; // Default fallback
    let politicalAffiliation = null;
    
    try {
      let clerkUserForAffiliation = null;
      
      if (isAuthenticated && userId && userInfo) {
        // Use the user info we already retrieved
        authorName = userInfo.username || 
                    userInfo.firstName || 
                    userInfo.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    'Anonymous';
        clerkUserForAffiliation = userInfo;
      } else if (isAuthenticated && userId) {
        // Try to get user info from Clerk client using the userId we already have
        try {
          const clerkUser = await clerkClient.users.getUser(userId);
          authorName = clerkUser.username || 
                      clerkUser.firstName || 
                      clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                      'Anonymous';
          clerkUserForAffiliation = clerkUser;
        } catch (clerkError) {
          // Fallback to currentUser
          try {
            const user = await currentUser();
            if (user) {
              authorName = user.username || 
                          user.firstName || 
                          user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                          'Anonymous';
              clerkUserForAffiliation = user;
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
      
      // Try to get political affiliation
      if (isAuthenticated && userId) {
        try {
          // Check Clerk public metadata
          if (clerkUserForAffiliation?.publicMetadata?.politicalAffiliation) {
            politicalAffiliation = clerkUserForAffiliation.publicMetadata.politicalAffiliation as string;
          } else {
            // Fallback to user_preferences table in Supabase
            const { data: preferences } = await supabase
              .from('user_preferences')
              .select('political_affiliation')
              .eq('user_id', userId)
              .single();
            
            if (preferences?.political_affiliation) {
              politicalAffiliation = preferences.political_affiliation;
            }
          }
        } catch (prefError) {
          // Silently fail - affiliation will be null
        }
      }
    } catch (authError) {
      // Use Anonymous for unauthenticated users
      authorName = 'Anonymous';
    }

    // Format author with affiliation if available
    const authorWithAffiliation = politicalAffiliation && 
                                  politicalAffiliation !== 'Not Affiliated' && 
                                  politicalAffiliation !== 'none'
      ? `${authorName}|${politicalAffiliation}`
      : authorName;

    // Create new user question in the database
    const newQuestion = {
      id: randomUUID(),
      title,
      content,
      author: authorWithAffiliation,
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
      return NextResponse.json({ error: 'Failed to save question' }, { status: 500 });
    }


    return NextResponse.json({ 
      success: true, 
      question: savedQuestion 
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

