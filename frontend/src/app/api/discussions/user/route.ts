import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { randomUUID } from 'crypto';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  console.log('=== GET DISCUSSIONS API DEBUG START ===');
  console.log('GET API - Request method:', request.method);
  console.log('GET API - Request URL:', request.url);
  console.log('GET API - Request headers:', Object.fromEntries(request.headers.entries()));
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
    
    // Continue without authentication - allow anonymous viewing of discussions
    console.log('Discussions API GET - Continuing without authentication for public viewing');

    if (!supabase) {
      console.log('GET API - Supabase not configured');
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('Discussions API GET - Fetching discussions for userId:', userId);

    // First, let's see ALL discussions (visible to everyone)
    const { data: allDiscussions, error: allError } = await supabase
      .from('user_discussions')
      .select('*')
      .order('created_at', { ascending: false });

    console.log('ALL discussions for user:', allDiscussions?.length || 0, allDiscussions?.map(d => ({ id: d.id, type: d.type, title: d.title, article_id: d.article_id })));

    // Fetch ALL discussions (both article discussions and user discussions) - visible to everyone
    const { data: discussions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('GET API - Error fetching user discussions:', error);
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }

    console.log('Discussions API GET - Found discussions:', discussions?.length || 0, discussions);
    
    // Debug: Log the types of discussions returned
    if (discussions && discussions.length > 0) {
      console.log('Discussion types found:', discussions.map(d => ({ id: d.id, type: d.type, title: d.title, article_id: d.article_id })));
    } else {
      console.log('No discussions found or empty array');
    }

    console.log('=== GET DISCUSSIONS API SUCCESS ===');
    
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
          console.log(`Could not fetch user info for ${discussion.user_id}:`, error);
          // If Clerk can't find the user, use Anonymous instead of the database value
          return {
            ...discussion,
            author: 'Anonymous'
          };
        }
      })
    );

    return NextResponse.json({
      success: true,
      discussions: discussionsWithUserInfo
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
  console.log('=== GET DISCUSSIONS API DEBUG END ===');
}

export async function POST(request: NextRequest) {
  try {
    console.log('=== POST DISCUSSIONS API DEBUG START ===');
    console.log('POST API - Request headers:', Object.fromEntries(request.headers.entries()));
    
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    let isAuthenticated = false;
    let authorName = 'Anonymous';
    
    try {
      // Try currentUser first
      const user = await currentUser();
      if (user) {
        userId = user.id;
        isAuthenticated = true;
        authorName = user.username || 
                    user.firstName || 
                    user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    'Anonymous';
        console.log('POST API - Clerk currentUser result:', { userId, hasUserId: !!userId, isAuthenticated, username: user.username, authorName });
      } else {
        // Fallback to auth() if currentUser doesn't work
        const authResult = await auth();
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
          } catch (clerkError) {
            console.log('Could not fetch user from clerkClient:', clerkError);
            authorName = 'Anonymous';
          }
        }
        console.log('POST API - Clerk auth fallback result:', { userId, hasUserId: !!userId, isAuthenticated, authorName });
      }
    } catch (authError) {
      console.log('Clerk authentication not available, using fallback approach:', authError);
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

    // Author name is already set above
    console.log('Using author name:', authorName);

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
  console.log('=== DELETE API DEBUG START ===');
  console.log('DELETE API - Request method:', request.method);
  console.log('DELETE API - Request URL:', request.url);
  console.log('DELETE API - Request headers:', Object.fromEntries(request.headers.entries()));
  try {
    // Get user ID from Clerk - DELETE requires authentication
    const authResult = await auth();
    const userId = authResult?.userId;
    
    console.log('DELETE API - Clerk auth result:', { userId, hasUserId: !!userId });
    
    if (!userId) {
      console.log('DELETE API - No authenticated user found');
      return NextResponse.json({ 
        error: 'Authentication required to delete discussion' 
      }, { status: 401 });
    }

    const body = await request.json();
    const { discussionId } = body;
    
    console.log('DELETE API - Request body:', { discussionId, userId });
    console.log('DELETE API - Request headers:', Object.fromEntries(request.headers.entries()));
    
    if (!discussionId) {
      console.log('DELETE API - Missing discussionId');
      return NextResponse.json({ 
        error: 'Discussion ID is required' 
      }, { status: 400 });
    }

    if (!supabase) {
      console.log('DELETE API - Supabase not configured');
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('DELETE API - Checking if discussion exists...');
    // First, get the discussion to verify ownership
    const { data: existingDiscussion, error: checkError } = await supabase
      .from('user_discussions')
      .select('id, user_id, title, type, article_id, author')
      .eq('id', discussionId)
      .single();

    console.log('DELETE API - Existing discussion check:', { existingDiscussion, checkError });

    if (checkError || !existingDiscussion) {
      console.error('DELETE API - Error fetching discussion:', checkError);
      return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
    }

    // Verify ownership - either by user_id match or by author name
    let canDelete = false;
    
    console.log('=== DELETE DISCUSSION AUTHORIZATION DEBUG ===');
    console.log('Discussion data:', {
      id: existingDiscussion.id,
      user_id: existingDiscussion.user_id,
      author: existingDiscussion.author,
      title: existingDiscussion.title
    });
    console.log('Current user ID:', userId);
    
    if (userId) {
      // Check if user_id matches (for new posts with Clerk IDs)
      canDelete = existingDiscussion.user_id === userId;
      console.log('Level 1 - user_id match:', { 
        discussionUserId: existingDiscussion.user_id, 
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
          derivedAuthorName: authorName
        });
        
        canDelete = existingDiscussion.author === authorName;
        console.log('Level 2 - author name match:', { 
          discussionAuthor: existingDiscussion.author, 
          clerkAuthor: authorName, 
          match: canDelete 
        });
      } catch (clerkError) {
        console.log('Level 2 - Could not get Clerk user info:', clerkError);
        // If we can't get Clerk user info, we can't verify ownership
        canDelete = false;
      }
    }

    // Additional fallback: if we have a Clerk userId but can't match by user_id or author name,
    // and the discussion has a custom user_id format, allow deletion if author matches
    if (!canDelete && userId && userId.startsWith('user_') && existingDiscussion.user_id && existingDiscussion.user_id.startsWith('user-') && !existingDiscussion.user_id.startsWith('user_')) {
      console.log('Level 3 - Custom user_id fallback triggered');
      // This is a custom user_id format, try to get user info again
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        const authorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0];
        
        canDelete = existingDiscussion.author === authorName;
        console.log('Level 3 - Fallback author name match for custom user_id:', { 
          discussionAuthor: existingDiscussion.author, 
          clerkAuthor: authorName, 
          discussionUserId: existingDiscussion.user_id,
          currentUserId: userId,
          match: canDelete 
        });
      } catch (clerkError) {
        console.log('Level 3 - Could not get Clerk user info in fallback:', clerkError);
      }
    }
    
    console.log('Final authorization result:', { canDelete });
    console.log('=== END DELETE DISCUSSION AUTHORIZATION DEBUG ===');

    if (!canDelete) {
      console.log('User not authorized to delete this discussion');
      return NextResponse.json({ error: 'Not authorized to delete this discussion' }, { status: 403 });
    }

    console.log('DELETE API - Discussion found, proceeding with deletion:', existingDiscussion);

    // PERMANENTLY DELETE the discussion from Supabase
    const { error } = await supabase
      .from('user_discussions')
      .delete()
      .eq('id', discussionId);

    console.log('DELETE API - Delete result:', { error });

    if (error) {
      console.error('DELETE API - Error deleting user discussion:', error);
      return NextResponse.json({ error: 'Failed to delete discussion' }, { status: 500 });
    }

    console.log('DELETE API - Successfully deleted discussion:', discussionId);
    console.log('=== DELETE API SUCCESS ===');

    return NextResponse.json({ 
      success: true, 
      message: 'Discussion deleted successfully' 
    });
  } catch (error) {
    console.error('=== DELETE API EXCEPTION ===');
    console.error('Error deleting user discussion:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace available');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
  console.log('=== DELETE API DEBUG END ===');
}