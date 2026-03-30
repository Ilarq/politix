import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, currentUser, getAuth } from '@clerk/nextjs/server';
import { apiDebugEnabled } from '@/lib/server-debug';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

export async function POST(request: NextRequest) {
  try {
    const dbg = apiDebugEnabled();
    const body = await request.json();
    const { discussionId, userId: bodyUserId } = body;
    
    if (!discussionId) {
      return NextResponse.json({ 
        error: 'Discussion ID is required' 
      }, { status: 400 });
    }

    // Try to get user ID from Clerk authentication
    // Use multiple methods for reliability
    let userId = null;
    
    if (dbg) console.log('[Private Leave] Starting auth check...');
    
    try {
      // Method 1: Try getAuth with request (works with middleware - most reliable)
      try {
        const authResult = getAuth(request);
        if (dbg) {
          console.log('[Private Leave] getAuth result:', {
            hasUserId: !!authResult?.userId,
            userId: authResult?.userId,
            hasSessionId: !!authResult?.sessionId,
          });
        }
        if (authResult?.userId) {
          userId = authResult.userId;
        }
      } catch (getAuthError) {
        console.error('[Private Leave] getAuth error:', getAuthError);
      }
      
      // Method 2: Try currentUser() (more reliable than auth())
      if (!userId) {
        try {
          const user = await currentUser();
          if (dbg) {
            console.log('[Private Leave] currentUser result:', {
              hasUser: !!user,
              userId: user?.id,
              username: user?.username,
            });
          }
          if (user?.id) {
            userId = user.id;
          }
        } catch (currentUserError) {
          console.error('[Private Leave] currentUser error:', currentUserError);
        }
      }
      
      // Method 3: Fallback to auth()
      if (!userId) {
        try {
          const authResult = await auth();
          if (dbg) {
            console.log('[Private Leave] auth() result:', {
              hasAuthResult: !!authResult,
              userId: authResult?.userId,
              sessionId: authResult?.sessionId,
            });
          }
          userId = authResult?.userId;
        } catch (authError) {
          console.error('[Private Leave] auth() error:', authError);
        }
      }
    } catch (authError) {
      console.error('[Private Leave] Auth error:', authError);
    }
    
    // Fallback: If no userId found from auth methods, try using userId from request body
    if (!userId && bodyUserId && !bodyUserId.startsWith('anon-') && !bodyUserId.startsWith('temp-')) {
      if (dbg) console.log('[Private Leave] Using userId from request body as fallback:', bodyUserId);
      userId = bodyUserId;
    }
    
    if (dbg) {
      console.log('[Private Leave] Final auth state:', {
        userId,
        hasUserId: !!userId,
        bodyUserId,
        discussionId,
      });
    }

    if (!userId || userId.startsWith('anon-')) {
      return NextResponse.json({ 
        error: 'You must be signed in to leave a private discussion' 
      }, { status: 401 });
    }

    // Check if the discussion exists and is private
    const { data: discussion, error: discussionError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .eq('is_private', true)
      .single();

    if (discussionError || !discussion) {
      return NextResponse.json({ 
        error: 'Private discussion not found' 
      }, { status: 404 });
    }

    // Check if user is the creator
    const isCreator = discussion.user_id === userId;

    if (isCreator) {
      // If creator, delete the entire discussion and all memberships
      // First, delete all memberships
      const { error: membersError } = await supabase
        .from('private_discussion_members')
        .delete()
        .eq('discussion_id', discussionId);

      if (membersError) {
        console.error('[Private Leave] Error deleting members:', membersError);
      }

      // Delete all replies
      const { error: repliesError } = await supabase
        .from('user_discussion_replies')
        .delete()
        .eq('discussion_id', discussionId);

      if (repliesError) {
        console.error('[Private Leave] Error deleting replies:', repliesError);
      }

      // Delete the discussion itself
      const { error: deleteError } = await supabase
        .from('user_discussions')
        .delete()
        .eq('id', discussionId);

      if (deleteError) {
        return NextResponse.json({ 
          error: 'Failed to delete discussion',
          details: deleteError.message 
        }, { status: 500 });
      }

      return NextResponse.json({ 
        success: true,
        message: 'Private discussion deleted successfully'
      });
    } else {
      // If not creator, just remove from members table
      const { error: leaveError } = await supabase
        .from('private_discussion_members')
        .delete()
        .eq('discussion_id', discussionId)
        .eq('user_id', userId);

      if (leaveError) {
        return NextResponse.json({ 
          error: 'Failed to leave discussion',
          details: leaveError.message 
        }, { status: 500 });
      }

      return NextResponse.json({ 
        success: true,
        message: 'Successfully left private discussion'
      });
    }

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}



