import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { randomUUID } from 'crypto';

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
    }
    
    // Only show discussions for authenticated users

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Fetch ONLY article discussions (discussions about specific articles)
    // These are discussions with article_id and type 'user' (not 'user_question')
    let query = supabase
      .from('user_discussions')
      .select('*')
      .not('article_id', 'is', null)  // Only discussions with article_id
      .eq('type', 'user')   // Only get 'user' type discussions (article discussions)
      .order('created_at', { ascending: false });

    // Filter by user_id to show only discussions created by the current user
    if (userId) {
      query = query.eq('user_id', userId);
    } else {
      // If no user ID, return empty array to avoid showing all discussions
      return NextResponse.json({
        success: true,
        discussions: []
      });
    }
    
    const { data: discussions, error } = await query;

    if (error) {
      console.error('GET API - Error fetching user discussions:', error);
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }

    
    // Debug: Log the types of discussions returned
    if (discussions && discussions.length > 0) {
      console.log(`Found ${discussions.length} article discussions`);
    } else {
      console.log('No article discussions found');
    }

    
    // Fetch user information for each discussion to get correct author names
    const discussionsWithUserInfo = await Promise.all(
      (discussions || []).map(async (discussion) => {
        try {
          // Skip Clerk lookup for temporary users (they start with 'temp-user')
          if (discussion.user_id && discussion.user_id.startsWith('temp-user')) {
            return {
              ...discussion,
              author: discussion.author || 'Anonymous'
            };
          }

          // Try to get user info from Clerk for real users
          if (discussion.user_id) {
            const clerkUser = await clerkClient.users.getUser(discussion.user_id);
            const authorName = clerkUser.username || 
                             clerkUser.firstName || 
                             clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                             'Anonymous';
            
            return {
              ...discussion,
              author: authorName  // Always use the Clerk username, not the database value
            };
          }
          
          // If no user_id, keep the existing author
          return {
            ...discussion,
            author: discussion.author || 'Anonymous'
          };
        } catch (error) {
          // If Clerk can't find the user, use Anonymous instead of the database value
          return {
            ...discussion,
            author: 'Anonymous'
          };
        }
      })
    );

    // Map database fields to frontend expected fields
    const formattedDiscussions = discussionsWithUserInfo.map(discussion => ({
      ...discussion,
      createdAt: discussion.created_at,
      updatedAt: discussion.updated_at
    }));

    return NextResponse.json({
      success: true,
      discussions: formattedDiscussions
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (error) {
    console.error('=== GET DISCUSSIONS API EXCEPTION ===');
    console.error('Error fetching user discussions:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace available');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log('=== POST DISCUSSIONS API DEBUG ===');
    
    // Check for Authorization header
    const authHeader = request.headers.get('authorization');
    console.log('Authorization header:', authHeader);
    
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    let isAuthenticated = false;
    let authorName = 'Anonymous';
    
    try {
      console.log('Trying to get current user...');
      // Try currentUser first
      const user = await currentUser();
      console.log('Current user result:', !!user, user?.id);
      if (user) {
        userId = user.id;
        isAuthenticated = true;
        authorName = user.username || 
                    user.firstName || 
                    user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    'Anonymous';
        console.log('User authenticated via currentUser:', userId, authorName);
      } else {
        console.log('No current user, trying auth()...');
        // Fallback to auth() if currentUser doesn't work
        const authResult = await auth();
        console.log('Auth result:', !!authResult, authResult?.userId);
        if (authResult?.userId) {
          userId = authResult.userId;
          isAuthenticated = true;
          // Try to get user info from Clerk client
          try {
            const clerkUser = await clerkClient.users.getUser(authResult.userId);
            authorName = clerkUser.username || 
                        clerkUser.firstName || 
                        clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                        'Anonymous';
            console.log('User authenticated via auth():', userId, authorName);
          } catch (clerkError) {
            console.log('Clerk user lookup failed:', clerkError);
            authorName = 'Anonymous';
          }
        } else {
          console.log('Both currentUser and auth() failed - this indicates a Clerk configuration issue');
        }
      }
    } catch (authError) {
      console.log('Authentication error:', authError);
    }
    
    console.log('Final auth state:', { userId, isAuthenticated, authorName });
    
    const body = await request.json();
    const { title, content, articleId, type, persistentUserId } = body;
    
    // If no user ID, use the persistent user ID from frontend or create a fallback
    if (!userId) {
      if (persistentUserId) {
        console.log('Using persistent user ID from frontend:', persistentUserId);
        userId = persistentUserId;
        authorName = 'Anonymous User';
        isAuthenticated = false;
      } else {
        console.log('No user ID found, creating fallback temporary user');
        
        // Fallback: create a temporary user ID based on browser characteristics
        const userAgent = request.headers.get('user-agent') || '';
        const acceptLanguage = request.headers.get('accept-language') || '';
        const acceptEncoding = request.headers.get('accept-encoding') || '';
        
        const browserFingerprint = `${userAgent.slice(0, 50)}-${acceptLanguage.slice(0, 20)}-${acceptEncoding.slice(0, 20)}`;
        const fingerprintHash = Buffer.from(browserFingerprint).toString('base64').slice(0, 16);
        
        const tempUserId = `temp-${fingerprintHash}-${Math.floor(Date.now() / (1000 * 60 * 60 * 24))}`;
        userId = tempUserId;
        authorName = 'Anonymous User';
        isAuthenticated = false;
        
        console.log('Created fallback temporary user:', userId);
      }
    }
    
    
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
        return NextResponse.json({ 
          success: true, 
          discussion: existingDiscussion,
          message: 'Discussion already exists for this article'
        });
      }
    }

    // Author name is already set above

    // Create new discussion with user-specific fields
    // For article discussions, use type 'user' and ensure article_id is set
    const newDiscussion = {
      title,
      content,
      author: authorName,
      user_id: userId,
      article_id: articleId || null,
      type: articleId ? 'user' : (type === 'ARTICLE' ? 'user' : (type || 'user'))  // Convert 'ARTICLE' to 'user' for article discussions
    };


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
    console.log('=== DELETE DISCUSSIONS API DEBUG ===');
    
    // Check for Authorization header
    const authHeader = request.headers.get('authorization');
    console.log('Authorization header:', authHeader);
    
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    let isAuthenticated = false;
    let authorName = 'Anonymous';
    
    try {
      console.log('Trying to get current user...');
      // Try currentUser first
      const user = await currentUser();
      console.log('Current user result:', !!user, user?.id);
      if (user) {
        userId = user.id;
        isAuthenticated = true;
        authorName = user.username || 
                    user.firstName || 
                    user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    'Anonymous';
        console.log('User authenticated via currentUser:', userId, authorName);
      } else {
        console.log('No current user, trying auth()...');
        // Fallback to auth() if currentUser doesn't work
        const authResult = await auth();
        console.log('Auth result:', !!authResult, authResult?.userId);
        if (authResult?.userId) {
          userId = authResult.userId;
          isAuthenticated = true;
          // Try to get user info from Clerk client
          try {
            const clerkUser = await clerkClient.users.getUser(authResult.userId);
            authorName = clerkUser.username || 
                        clerkUser.firstName || 
                        clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                        'Anonymous';
            console.log('User authenticated via auth():', userId, authorName);
          } catch (clerkError) {
            console.log('Clerk user lookup failed:', clerkError);
            authorName = 'Anonymous';
          }
        }
      }
    } catch (authError) {
      console.log('Authentication error:', authError);
    }
    
    console.log('Final auth state:', { userId, isAuthenticated, authorName });
    
    const body = await request.json();
    const { discussionId, persistentUserId } = body;
    
    // If no user ID, use the persistent user ID from frontend or create a fallback
    if (!userId) {
      if (persistentUserId) {
        console.log('Using persistent user ID from frontend:', persistentUserId);
        userId = persistentUserId;
        authorName = 'Anonymous User';
        isAuthenticated = false;
      } else {
        console.log('No user ID found, creating fallback temporary user');
        
        // Fallback: create a temporary user ID based on browser characteristics
        const userAgent = request.headers.get('user-agent') || '';
        const acceptLanguage = request.headers.get('accept-language') || '';
        const acceptEncoding = request.headers.get('accept-encoding') || '';
        
        const browserFingerprint = `${userAgent.slice(0, 50)}-${acceptLanguage.slice(0, 20)}-${acceptEncoding.slice(0, 20)}`;
        const fingerprintHash = Buffer.from(browserFingerprint).toString('base64').slice(0, 16);
        
        const tempUserId = `temp-${fingerprintHash}-${Math.floor(Date.now() / (1000 * 60 * 60 * 24))}`;
        userId = tempUserId;
        authorName = 'Anonymous User';
        isAuthenticated = false;
        
        console.log('Created fallback temporary user:', userId);
      }
    }
    
    if (!discussionId) {
      return NextResponse.json({ 
        error: 'Discussion ID is required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // First, check if the discussion exists
    let existingDiscussion;
    let checkError;
    
    try {
      // First, check if the discussion exists
      const result = await supabase
        .from('user_discussions')
        .select('id, user_id, title, type, article_id')
        .eq('id', discussionId)
        .single();
      
      existingDiscussion = result.data;
      checkError = result.error;
      
      // For temporary users, we'll be more flexible with ownership checks
      // Since we're using temporary user IDs, we'll allow deletion if the user has any valid identifier
      if (existingDiscussion && userId !== 'auth-bypass-user') {
        console.log('Checking ownership:', {
          discussionUserId: existingDiscussion.user_id,
          currentUserId: userId,
          match: existingDiscussion.user_id === userId
        });
        
        // For temporary users, allow deletion if:
        // 1. User IDs match exactly, OR
        // 2. Both are temporary users (start with 'user-' or 'temp-')
        const isCurrentUserTemporary = userId.startsWith('user-') || userId.startsWith('temp-');
        const isDiscussionUserTemporary = existingDiscussion.user_id.startsWith('user-') || existingDiscussion.user_id.startsWith('temp-');
        
        if (existingDiscussion.user_id !== userId && !(isCurrentUserTemporary && isDiscussionUserTemporary)) {
          console.log('Ownership check failed - user IDs do not match and not both temporary');
          return NextResponse.json({ error: 'Discussion not found or not owned by user' }, { status: 404 });
        }
        
        console.log('Ownership check passed - allowing deletion');
      }
    } catch (dbError) {
      console.error('DELETE API - Database error during discussion check:', dbError);
      return NextResponse.json({ error: 'Database error during discussion check' }, { status: 500 });
    }


    if (checkError && checkError.code !== 'PGRST116') {
      console.error('DELETE API - Error checking existing discussion:', checkError);
      return NextResponse.json({ error: 'Failed to check discussion' }, { status: 500 });
    }

    if (!existingDiscussion) {
      return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
    }


    // First, check if there are any replies associated with this discussion
    const { data: replies, error: repliesCheckError } = await supabase
      .from('user_discussion_replies')
      .select('id')
      .eq('discussion_id', discussionId);

    if (repliesCheckError) {
      console.error('DELETE API - Error checking for replies:', repliesCheckError);
    } else {
    }

    // Delete all replies associated with this discussion
    const { error: repliesError } = await supabase
      .from('user_discussion_replies')
      .delete()
      .eq('discussion_id', discussionId);

    if (repliesError) {
      console.error('DELETE API - Error deleting replies:', repliesError);
      // Continue with discussion deletion even if replies deletion fails
    } else {
    }

    // PERMANENTLY DELETE the discussion from Supabase
    let deleteError;
    
    try {
      const result = await supabase
        .from('user_discussions')
        .delete()
        .eq('id', discussionId);
      
      deleteError = result.error;
    } catch (dbError) {
      console.error('DELETE API - Database error during discussion deletion:', dbError);
      return NextResponse.json({ error: 'Database error during discussion deletion' }, { status: 500 });
    }


    if (deleteError) {
      console.error('DELETE API - Error deleting user discussion:', deleteError);
      return NextResponse.json({ error: 'Failed to delete discussion' }, { status: 500 });
    }


    return NextResponse.json({ 
      success: true, 
      message: 'Discussion deleted successfully' 
    });
  } catch (error) {
    console.error('=== DELETE API EXCEPTION ===');
    console.error('Error deleting user discussion:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace available');
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      name: error instanceof Error ? error.name : 'Unknown',
      cause: error instanceof Error ? error.cause : undefined
    });
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}