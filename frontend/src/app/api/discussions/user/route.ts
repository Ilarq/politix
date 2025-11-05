import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { randomUUID } from 'crypto';
import crypto from 'crypto';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Convert article ID to UUID format (same as used in comments API)
function articleIdToUUID(articleId: string): string {
  const hash = crypto.createHash('md5').update(articleId).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
}

export async function GET(request: NextRequest) {
  try {
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
    }
    
    // Also check for persistent user ID from frontend (for anonymous users)
    const persistentUserId = request.headers.get('x-persistent-user-id');
    
    // Use persistent user ID if no Clerk user ID is available
    if (!userId && persistentUserId) {
      userId = persistentUserId;
    }
    
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Fetch discussions that the user has joined
    // First get all discussions, then filter by participation
    let query = supabase
      .from('user_discussions')
      .select('*')
      .not('article_id', 'is', null)  // Only discussions with article_id
      .eq('type', 'user')   // Only get 'user' type discussions (article discussions)
      .order('created_at', { ascending: false });

    // Only show discussions if user is authenticated
    if (!userId) {
      return NextResponse.json({
        success: true,
        discussions: []
      });
    }
    
    const { data: allDiscussions, error } = await query;

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }

    // Now filter to only include discussions the user has joined
    const joinedDiscussionIds = await supabase
      .from('discussion_participants')
      .select('discussion_id')
      .eq('user_id', userId);

    if (joinedDiscussionIds.error) {
      return NextResponse.json({ error: 'Failed to fetch participation' }, { status: 500 });
    }

    const joinedIds = joinedDiscussionIds.data.map(p => p.discussion_id);
    const userDiscussions = allDiscussions.filter(d => joinedIds.includes(d.id));

    // Calculate actual comment counts and recalculate vote counts for each discussion
    const discussionsWithCommentCounts = await Promise.all(
      userDiscussions.map(async (discussion) => {
        let updatedDiscussion = { ...discussion };
        
        // Recalculate vote counts from actual user votes (same logic as individual discussion endpoint)
        try {
          const { data: voteRows, error: votesErr } = await supabase
            .from('discussion_votes')
            .select('vote_value')
            .eq('discussion_id', discussion.id);
          
          const actualUp = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === 1).length : 0;
          const actualDown = voteRows && !votesErr ? voteRows.filter(v => v.vote_value === -1).length : 0;
          
          // Use actual user votes only (no seeded votes)
          updatedDiscussion.upvotes = actualUp;
          updatedDiscussion.downvotes = actualDown;
          
          // Update stored values in database if they don't match (async, don't wait)
          const storedUp = discussion.upvotes || 0;
          const storedDown = discussion.downvotes || 0;
          if (actualUp !== storedUp || actualDown !== storedDown) {
            supabase
              .from('user_discussions')
              .update({ upvotes: actualUp, downvotes: actualDown })
              .eq('id', discussion.id)
              .then(() => {}); // Fire and forget
          }
        } catch (mergeErr) {
          // If error occurs, use stored values or 0
          updatedDiscussion.upvotes = discussion.upvotes || 0;
          updatedDiscussion.downvotes = discussion.downvotes || 0;
        }
        
        if (!discussion.article_id) {
          return { ...updatedDiscussion, comment_count: discussion.comment_count || 0 };
        }
        
        // Convert article_id to UUID format to match comments table
        // Comments are stored with UUID format (MD5 hash), so we need to convert
        let articleIdForQuery = discussion.article_id;
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(discussion.article_id)) {
          // Not a UUID format, convert it
          articleIdForQuery = articleIdToUUID(discussion.article_id);
        }
        
        // Count comments for this article (try both formats to be safe)
        const { count, error: countError } = await supabase
          .from('comments')
          .select('*', { count: 'exact', head: true })
          .eq('article_id', articleIdForQuery);
        
        // If no results with UUID format, try the original format
        let actualCommentCount = countError ? 0 : (count || 0);
        if (actualCommentCount === 0 && articleIdForQuery !== discussion.article_id) {
          const { count: countOriginal, error: errorOriginal } = await supabase
            .from('comments')
            .select('*', { count: 'exact', head: true })
            .eq('article_id', discussion.article_id);
          
          if (!errorOriginal && countOriginal) {
            actualCommentCount = countOriginal;
          }
        }
        
        // Fallback to stored count if we couldn't find any comments
        if (actualCommentCount === 0) {
          actualCommentCount = discussion.comment_count || 0;
        }
        
        return {
          ...updatedDiscussion,
          comment_count: actualCommentCount
        };
      })
    );

    return NextResponse.json({
      success: true,
      discussions: discussionsWithCommentCounts
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    
    // Check for Authorization header
    const authHeader = request.headers.get('authorization');
    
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
            authorName = 'Anonymous';
          }
        } else {
        }
      }
    } catch (authError) {
    }
    
    
    const body = await request.json();
    const { title, content, articleId, type, persistentUserId, articleSource } = body;
    
    // If no user ID, use the persistent user ID from frontend or create a fallback
    if (!userId) {
      if (persistentUserId) {
        userId = persistentUserId;
        authorName = 'Anonymous User';
        isAuthenticated = false;
      } else {
        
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

    // Check if discussion already exists for this article (global, not user-specific)
    if (articleId) {
      const { data: existingDiscussion, error: checkError } = await supabase
        .from('user_discussions')
        .select('*')
        .eq('article_id', articleId)
        .eq('type', 'user')
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        // Error checking for existing discussion - continue anyway
      }

      if (existingDiscussion) {
        // Discussion already exists globally - just return it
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
    // Use article source as author if available, otherwise use user's name
    const discussionAuthor = articleSource || authorName;
    
    // Do not seed votes from article votes; discussions should start at 0-0
    const seedUpvotes = 0;
    const seedDownvotes = 0;

    const newDiscussion = {
      title,
      content,
      author: discussionAuthor,
      user_id: userId,
      article_id: articleId || null,
      type: articleId ? 'user' : (type === 'ARTICLE' ? 'user' : (type || 'user')),
      upvotes: seedUpvotes,
      downvotes: seedDownvotes
    };


    // Store the discussion in Supabase
    const { data: savedDiscussion, error } = await supabase
      .from('user_discussions')
      .insert([newDiscussion])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: 'Failed to save discussion' }, { status: 500 });
    }


    return NextResponse.json({ 
      success: true, 
      discussion: savedDiscussion 
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    
    // Check for Authorization header
    const authHeader = request.headers.get('authorization');
    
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
            authorName = 'Anonymous';
          }
        }
      }
    } catch (authError) {
    }
    
    
    const body = await request.json();
    const { discussionId, persistentUserId } = body;
    
    // If no user ID, use the persistent user ID from frontend or create a fallback
    if (!userId) {
      if (persistentUserId) {
        userId = persistentUserId;
        authorName = 'Anonymous User';
        isAuthenticated = false;
      } else {
        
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
        
        // For temporary users, allow deletion if:
        // 1. User IDs match exactly, OR
        // 2. Both are temporary users (start with 'user-' or 'temp-')
        const isCurrentUserTemporary = userId.startsWith('user-') || userId.startsWith('temp-');
        const isDiscussionUserTemporary = existingDiscussion.user_id.startsWith('user-') || existingDiscussion.user_id.startsWith('temp-');
        
        if (existingDiscussion.user_id !== userId && !(isCurrentUserTemporary && isDiscussionUserTemporary)) {
          return NextResponse.json({ error: 'Discussion not found or not owned by user' }, { status: 404 });
        }
        
      }
    } catch (dbError) {
      return NextResponse.json({ error: 'Database error during discussion check' }, { status: 500 });
    }


    if (checkError && checkError.code !== 'PGRST116') {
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
    } else {
    }

    // Delete all replies associated with this discussion
    const { error: repliesError } = await supabase
      .from('user_discussion_replies')
      .delete()
      .eq('discussion_id', discussionId);

    if (repliesError) {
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
      return NextResponse.json({ error: 'Database error during discussion deletion' }, { status: 500 });
    }


    if (deleteError) {
      return NextResponse.json({ error: 'Failed to delete discussion' }, { status: 500 });
    }


    return NextResponse.json({ 
      success: true, 
      message: 'Discussion deleted successfully' 
    });
  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}