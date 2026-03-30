import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { clerkClient, auth, currentUser, getAuth } from '@clerk/nextjs/server';
import { apiDebugEnabled } from '@/lib/server-debug';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

export async function GET(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const dbg = apiDebugEnabled();
    const { discussionId } = params;
    
    // Get user ID for access check
    // Use multiple methods for reliability
    let userId = null;
    
    // Check query parameter for userId FIRST (most reliable for API routes in publicRoutes)
    const queryUserId = request.nextUrl.searchParams.get('userId');
    if (dbg) {
      console.log('[Discussion Get] Query params:', {
        queryUserId,
        allParams: Object.fromEntries(request.nextUrl.searchParams.entries()),
      });
    }
    
    // Prioritize query parameter if provided and valid
    if (queryUserId && !queryUserId.startsWith('anon-') && !queryUserId.startsWith('temp-')) {
      userId = queryUserId;
      if (dbg) console.log('[Discussion Get] Using userId from query parameter:', userId);
    }
    
    // If no userId from query, try Clerk auth methods
    if (!userId) {
      try {
        // Method 1: Try getAuth with request (works with middleware - most reliable)
        try {
          const authResult = getAuth(request);
          if (authResult?.userId) {
            userId = authResult.userId;
            if (dbg) console.log('[Discussion Get] Using userId from getAuth:', userId);
          }
        } catch (getAuthError) {
          if (dbg) console.log('[Discussion Get] getAuth error:', getAuthError);
        }
        
        // Method 2: Try currentUser() (more reliable than auth())
        if (!userId) {
          try {
            const user = await currentUser();
            if (user?.id) {
              userId = user.id;
              if (dbg) console.log('[Discussion Get] Using userId from currentUser:', userId);
            }
          } catch (currentUserError) {
            if (dbg) console.log('[Discussion Get] currentUser error:', currentUserError);
          }
        }
        
        // Method 3: Fallback to auth()
        if (!userId) {
          try {
            const authResult = await auth();
            if (authResult?.userId) {
              userId = authResult.userId;
              if (dbg) console.log('[Discussion Get] Using userId from auth():', userId);
            }
          } catch (authError) {
            if (dbg) console.log('[Discussion Get] auth() error:', authError);
          }
        }
      } catch (authError) {
        if (dbg) console.log('[Discussion Get] Auth error:', authError);
      }
    }

    if (dbg) {
      console.log('[Discussion Get] Auth state:', {
        discussionId,
        userId,
        queryUserId,
        hasUserId: !!userId,
        userIdType: userId?.substring(0, 10),
      });
    }

    // Fetch the specific user discussion with vote counts
    // Use service role key to bypass RLS for fetching the discussion
    const serviceSupabaseForFetch = supabaseServiceKey 
      ? createClient(supabaseUrl, supabaseServiceKey)
      : supabase;
    
    const { data: discussion, error } = await serviceSupabaseForFetch
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .single();

    if (error) {
      if (dbg) {
        console.log('[Discussion Get] Error fetching discussion:', {
          discussionId,
          error: error.message,
          code: error.code,
        });
      }
      return NextResponse.json(
        { error: 'Failed to fetch discussion', details: error.message },
        { status: 500 }
      );
    }

    if (!discussion) {
      if (dbg) console.log('[Discussion Get] Discussion not found:', { discussionId });
      return NextResponse.json(
        { error: 'Discussion not found' },
        { status: 404 }
      );
    }

    if (dbg) {
      console.log('[Discussion Get] Discussion found:', {
        discussionId,
        is_private: discussion.is_private,
        user_id: discussion.user_id,
        requestingUserId: userId,
        userIdsMatch: discussion.user_id === userId,
      });
    }

    // Check if discussion is private and if user has access
    if (discussion.is_private) {
      // Allow guests (user IDs starting with 'guest-')
      const isGuest = userId && userId.startsWith('guest-');
      
      // If not signed in and not a guest, deny access
      if (!userId || (userId.startsWith('anon-') && !isGuest)) {
        return NextResponse.json(
          { error: 'This is a private discussion. You must be signed in or join as a guest to view it.' },
          { status: 403 }
        );
      }

      // Check if user is the creator first (most common case)
      const isCreator = discussion.user_id === userId;
      
      // Check if user is a member of this private discussion (don't use .single() as it errors on no results)
      // Use service role key to bypass RLS for membership check
      const serviceSupabase = supabaseServiceKey 
        ? createClient(supabaseUrl, supabaseServiceKey)
        : supabase;
      
      const { data: memberships, error: membershipError } = await serviceSupabase
        .from('private_discussion_members')
        .select('id, guest_username')
        .eq('discussion_id', discussionId)
        .eq('user_id', userId);

      const isMember = memberships && memberships.length > 0;
      
      if (dbg) {
        console.log('[Discussion Access] Membership check:', {
          discussionId,
          userId,
          isGuest,
          isCreator,
          isMember,
          membershipsCount: memberships?.length,
          membershipError: membershipError?.message,
          hasServiceKey: !!supabaseServiceKey,
        });
      }

      // If user is neither creator nor member (including guests), deny access
      if (!isCreator && !isMember) {
        if (dbg) {
          console.log('[Discussion Access] Access denied:', {
            discussionId,
            userId,
            isGuest,
            isCreator,
            isMember,
            membershipError: membershipError?.message,
            membershipsCount: memberships?.length,
          });
        }
        return NextResponse.json(
          { error: 'You do not have access to this private discussion. Join with the 5-digit code to view it.' },
          { status: 403 }
        );
      }

      if (dbg) {
        console.log('[Discussion Access] Access granted:', {
          discussionId,
          userId,
          isGuest,
          isCreator,
          isMember,
        });
      }
    }

    // Fetch actual reply count
    const { data: replies, error: repliesError } = await supabase
      .from('user_discussion_replies')
      .select('id')
      .eq('discussion_id', discussionId);

    if (repliesError) {
    }

    const actualReplyCount = replies?.length || 0;


    // Use the author name directly from the database (set by our simple system)
    let authorName = discussion.author || 'Anonymous';
    let formattedDate = 'Unknown date';
    

    // Format the date properly
    if (discussion.created_at) {
      try {
        const date = new Date(discussion.created_at);
        formattedDate = date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (dateError) {
        formattedDate = 'Unknown date';
      }
    }

    // Recompute vote totals: seeded votes (stored) + actual user votes
    let mergedUpvotes = discussion.upvotes || 0;
    let mergedDownvotes = discussion.downvotes || 0;
    
    try {
      // Get actual user votes from discussion_votes table
      const { data: voteRows, error: votesErr } = await supabase
        .from('discussion_votes')
        .select('vote_value')
        .eq('discussion_id', discussionId);
      
      const storedUp = discussion.upvotes || 0;
      const storedDown = discussion.downvotes || 0;
      
      // Count actual user votes (if any)
      const actualUp = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === 1).length : 0;
      const actualDown = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === -1).length : 0;
      
      // REMOVED: Automatic vote seeding - discussions now start with 0-0 votes
      // Use actual user votes only
      mergedUpvotes = actualUp;
      mergedDownvotes = actualDown;
      
      // Update discussion with actual vote counts (no seeded votes)
      if (mergedUpvotes !== storedUp || mergedDownvotes !== storedDown) {
        await supabase
          .from('user_discussions')
          .update({ upvotes: mergedUpvotes, downvotes: mergedDownvotes })
          .eq('id', discussionId);
      }
    } catch (mergeErr) {
      // If error occurs, use stored values or 0
      mergedUpvotes = discussion.upvotes || 0;
      mergedDownvotes = discussion.downvotes || 0;
    }

    let authorImageUrl: string | null = null;
    if (discussion.user_id && String(discussion.user_id).startsWith('user_')) {
      try {
        const authorUser = await clerkClient.users.getUser(discussion.user_id);
        authorImageUrl = authorUser.imageUrl ?? null;
      } catch {
        authorImageUrl = null;
      }
    }

    // Return the discussion with updated author name, formatted date, vote counts, and reply count
    const updatedDiscussion = {
      ...discussion,
      author: authorName,
      createdAt: discussion.created_at,
      formattedDate: formattedDate,
      upvotes: mergedUpvotes,
      downvotes: mergedDownvotes,
      replyCount: actualReplyCount,
      comment_count: actualReplyCount,
      authorImageUrl,
    };

    
    return NextResponse.json({ discussion: updatedDiscussion });

  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
