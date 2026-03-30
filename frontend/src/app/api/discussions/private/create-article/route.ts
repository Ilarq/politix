import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser, getAuth, verifyToken } from '@clerk/nextjs/server';
import { apiDebugEnabled } from '@/lib/server-debug';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

// Generate a unique 5-digit code
function generatePrivateCode(): string {
  return Math.floor(10000 + Math.random() * 90000).toString();
}

export async function POST(request: NextRequest) {
  try {
    const dbg = apiDebugEnabled();
    const body = await request.json();
    const { articleId, articleTitle, articleSource, userId: bodyUserId } = body;
    
    // Try to get user ID from Clerk authentication
    let userId = null;
    let authorName = 'Anonymous';
    
    try {
      // Method 1: Try getAuth with request (most reliable for API routes with middleware)
      const authResult = getAuth(request);
      if (authResult?.userId) {
        userId = authResult.userId;
      }
      
      // Method 2: Try currentUser()
      if (!userId) {
        const user = await currentUser();
        if (user?.id) {
          userId = user.id;
          authorName = user.username || user.firstName || user.emailAddresses[0]?.emailAddress?.split('@')[0] || 'Anonymous';
        }
      }
      
      // Method 3: Fallback to auth()
      if (!userId) {
        const authResult = await auth();
        if (authResult?.userId) {
          userId = authResult.userId;
        }
      }
    } catch (authError) {
      if (dbg) console.log('[Private Article Create] Auth error:', authError);
    }

    // Fallback: If no userId found from auth methods, try using userId from request body
    if (!userId && bodyUserId && !bodyUserId.startsWith('anon-') && !bodyUserId.startsWith('temp-')) {
      if (dbg) console.log('[Private Article Create] Using userId from request body as fallback:', bodyUserId);
      userId = bodyUserId;
    }

    if (!userId || userId.startsWith('anon-')) {
      return NextResponse.json({ 
        error: 'You must be signed in to create a private discussion' 
      }, { status: 401 });
    }

    if (!articleId) {
      return NextResponse.json({ error: 'Article ID is required' }, { status: 400 });
    }

    // Get username from Clerk if not provided
    if (!authorName || authorName === 'Anonymous') {
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        authorName = clerkUser.username || 
                    clerkUser.firstName || 
                    clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    'Anonymous';
      } catch (userError) {
        console.error('[Private Article Create] Error fetching user from Clerk:', userError);
      }
    }

    // Generate unique private code
    let privateCode: string = '';
    let codeExists = true;
    let attempts = 0;
    const maxAttempts = 10;

    while (codeExists && attempts < maxAttempts) {
      privateCode = generatePrivateCode();
      
      // Check if code already exists
      const { data: existing } = await supabase
        .from('user_discussions')
        .select('id')
        .eq('private_code', privateCode)
        .single();
      
      codeExists = !!existing;
      attempts++;
    }

    if (codeExists || !privateCode) {
      return NextResponse.json({ 
        error: 'Failed to generate unique code. Please try again.' 
      }, { status: 500 });
    }

    // Create discussion title and content
    const discussionTitle = articleTitle || `Private Discussion: Article ${articleId}`;
    const discussionContent = `Private discussion about: ${articleTitle || 'this article'}`;
    const discussionAuthor = articleSource || authorName;

    // Create new private discussion with article_id
    const newDiscussion = {
      title: discussionTitle,
      content: discussionContent,
      author: discussionAuthor,
      user_id: userId,
      article_id: articleId,
      type: 'user',
      is_private: true,
      private_code: privateCode,
      upvotes: 0,
      downvotes: 0
    };

    const { data: savedDiscussion, error: insertError } = await supabase
      .from('user_discussions')
      .insert([newDiscussion])
      .select()
      .single();

    if (insertError) {
      console.error('[Private Article Create] Error inserting discussion:', insertError);
      return NextResponse.json({ 
        error: 'Failed to create private discussion', 
        details: insertError.message 
      }, { status: 500 });
    }

    // Add creator to private_discussion_members table
    const { error: memberError } = await supabase
      .from('private_discussion_members')
      .insert([{
        discussion_id: savedDiscussion.id,
        user_id: userId,
        joined_at: new Date().toISOString()
      }]);

    if (memberError) {
      console.error('[Private Article Create] Error adding creator to members:', memberError);
      // Don't fail the request, but log the error
    }

    return NextResponse.json({ 
      success: true, 
      discussion: savedDiscussion,
      privateCode: privateCode,
      message: 'Private discussion created successfully'
    });

  } catch (error) {
    console.error('[Private Article Create] Internal error:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

