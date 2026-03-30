import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, currentUser, getAuth } from '@clerk/nextjs/server';
import { apiDebugEnabled } from '@/lib/server-debug';
import { validateGuestUsername } from '@/lib/profanity-filter';
import { randomUUID } from 'crypto';
import { xpAwardActivity, isClerkUserId } from '@/lib/server-xp';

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
    const { privateCode, userId: bodyUserId, guestUsername, isGuest } = body;
    
    if (!privateCode || privateCode.length !== 5) {
      return NextResponse.json({ 
        error: 'Invalid private code. Code must be 5 digits.' 
      }, { status: 400 });
    }

    // Try to get user ID from Clerk authentication
    // Use multiple methods for reliability
    let userId = null;
    
    if (dbg) console.log('[Private Join] Starting auth check...');
    
    try {
      // Method 1: Try getAuth with request (works with middleware - most reliable)
      try {
        const authResult = getAuth(request);
        if (dbg) {
          console.log('[Private Join] getAuth result:', {
            hasUserId: !!authResult?.userId,
            userId: authResult?.userId,
            hasSessionId: !!authResult?.sessionId,
          });
        }
        if (authResult?.userId) {
          userId = authResult.userId;
        }
      } catch (getAuthError) {
        console.error('[Private Join] getAuth error:', getAuthError);
      }
      
      // Method 2: Try currentUser() (more reliable than auth())
      if (!userId) {
        try {
          const user = await currentUser();
          if (dbg) {
            console.log('[Private Join] currentUser result:', {
              hasUser: !!user,
              userId: user?.id,
              username: user?.username,
            });
          }
          if (user?.id) {
            userId = user.id;
          }
        } catch (currentUserError) {
          console.error('[Private Join] currentUser error:', currentUserError);
        }
      }
      
      // Method 3: Fallback to auth()
      if (!userId) {
        try {
          const authResult = await auth();
          if (dbg) {
            console.log('[Private Join] auth() result:', {
              hasAuthResult: !!authResult,
              userId: authResult?.userId,
              sessionId: authResult?.sessionId,
            });
          }
          userId = authResult?.userId;
        } catch (authError) {
          console.error('[Private Join] auth() error:', authError);
        }
      }
    } catch (authError) {
      console.error('[Private Join] Auth error:', authError);
    }
    
    // Fallback: If no userId found from auth methods, try using userId from request body
    // This is a last resort when routes are in publicRoutes and Clerk auth doesn't work
    if (!userId && bodyUserId && !bodyUserId.startsWith('anon-') && !bodyUserId.startsWith('temp-')) {
      if (dbg) console.log('[Private Join] Using userId from request body as fallback:', bodyUserId);
      userId = bodyUserId;
    }
    
    if (dbg) {
      console.log('[Private Join] Final auth state:', {
        userId,
        hasUserId: !!userId,
        bodyUserId,
        isGuest,
        guestUsername,
      });
    }

    // Find the private discussion by code first (needed for both authenticated and guest users)
    const { data: discussion, error: discussionError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('private_code', privateCode)
      .eq('is_private', true)
      .single();

    if (discussionError || !discussion) {
      return NextResponse.json({ 
        error: 'Invalid private code. Discussion not found.' 
      }, { status: 404 });
    }

    // Handle guest joining
    if (isGuest === true) {
      // Validate guest username
      if (!guestUsername || typeof guestUsername !== 'string') {
        return NextResponse.json({ 
          error: 'Guest username is required' 
        }, { status: 400 });
      }

      const validation = validateGuestUsername(guestUsername);
      if (!validation.isValid) {
        return NextResponse.json({ 
          error: validation.error || 'Invalid username' 
        }, { status: 400 });
      }

      const trimmedUsername = guestUsername.trim();
      
      // Generate a temporary user ID for the guest
      const guestUserId = `guest-${discussion.id}-${randomUUID()}`;

      // Check if this guest username is already taken in this discussion
      const { data: existingGuest } = await supabase
        .from('private_discussion_members')
        .select('id, guest_username')
        .eq('discussion_id', discussion.id)
        .eq('guest_username', trimmedUsername)
        .single();

      if (existingGuest) {
        return NextResponse.json({ 
          error: 'This username is already taken in this discussion. Please choose a different one.' 
        }, { status: 409 });
      }

      // Add guest as a member
      const { error: memberError } = await supabase
        .from('private_discussion_members')
        .insert([{
          discussion_id: discussion.id,
          user_id: guestUserId,
          guest_username: trimmedUsername,
          joined_at: new Date().toISOString()
        }]);

      if (memberError) {
        return NextResponse.json({ 
          error: 'Failed to join discussion',
          details: memberError.message 
        }, { status: 500 });
      }

      return NextResponse.json({ 
        success: true,
        message: 'Successfully joined private discussion as guest',
        discussion: discussion,
        guestUserId: guestUserId,
        guestUsername: trimmedUsername,
        isGuest: true
      });
    }

    // Handle authenticated user joining
    // Require authentication for non-guest users
    if (!userId || userId.startsWith('anon-')) {
      return NextResponse.json({ 
        error: 'You must be signed in to join a private discussion, or join as a guest' 
      }, { status: 401 });
    }

    // Check if user is already a member
    const { data: existingMember } = await supabase
      .from('private_discussion_members')
      .select('id')
      .eq('discussion_id', discussion.id)
      .eq('user_id', userId)
      .single();

    if (existingMember) {
      return NextResponse.json({ 
        success: true,
        message: 'You are already a member of this discussion',
        discussion: discussion
      });
    }

    // Add user as a member
    const { error: memberError } = await supabase
      .from('private_discussion_members')
      .insert([{
        discussion_id: discussion.id,
        user_id: userId,
        joined_at: new Date().toISOString()
      }]);

    if (memberError) {
      return NextResponse.json({ 
        error: 'Failed to join discussion',
        details: memberError.message 
      }, { status: 500 });
    }

    if (isClerkUserId(userId)) {
      await xpAwardActivity(userId, 'JOIN_PRIVATE_DISCUSSION');
    }

    return NextResponse.json({ 
      success: true,
      message: 'Successfully joined private discussion',
      discussion: discussion
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

