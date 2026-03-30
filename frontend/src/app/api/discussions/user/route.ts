import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser, getAuth } from '@clerk/nextjs/server';
import { randomUUID } from 'crypto';
import crypto from 'crypto';
import { xpAwardActivity, isClerkUserId } from '@/lib/server-xp';
import { apiDebugEnabled } from '@/lib/server-debug';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);
// Use service role key for admin queries (bypasses RLS)
const supabaseAdmin = supabaseServiceKey ? createClient(supabaseUrl, supabaseServiceKey) : supabase;

// Convert article ID to UUID format (same as used in comments API)
function articleIdToUUID(articleId: string): string {
  const hash = crypto.createHash('md5').update(articleId).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
}

export async function GET(request: NextRequest) {
  try {
    const dbg = apiDebugEnabled();
    // Try to get user ID from Clerk, but don't fail if not available
    let userId = null;
    try {
      const requestAuth = getAuth(request);
      if (requestAuth?.userId) {
        userId = requestAuth.userId;
      }
    } catch (authError) {
    }
    if (!userId) {
      try {
        const authResult = await auth();
        userId = authResult?.userId;
      } catch (authError) {
      }
    }
    
    // Also check for persistent user ID from frontend (for anonymous users)
    const persistentUserId = request.headers.get('x-persistent-user-id');
    
    // Use persistent user ID if no Clerk user ID is available
    if (!userId && persistentUserId) {
      userId = persistentUserId;
    }
    
    if (!supabaseAdmin) {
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
        
        // Count comments for this article using admin client to bypass RLS
        // Try UUID format first
        const { count, error: countError } = await supabaseAdmin
          .from('comments')
          .select('*', { count: 'exact', head: true })
          .eq('article_id', articleIdForQuery);
        
        let actualCommentCount = countError ? 0 : (count || 0);
        
        // If no results with UUID format, try the original format
        if (actualCommentCount === 0 && articleIdForQuery !== discussion.article_id) {
          const { count: countOriginal, error: errorOriginal } = await supabaseAdmin
            .from('comments')
            .select('*', { count: 'exact', head: true })
            .eq('article_id', discussion.article_id);
          
          if (!errorOriginal && countOriginal) {
            actualCommentCount = countOriginal;
          }
        }
        
        // Also try a LIKE query in case article_id contains special characters
        if (actualCommentCount === 0) {
          // Try partial match - some article_ids might have special characters
          const cleanedId = discussion.article_id.replace(/[^a-zA-Z0-9-]/g, '');
          if (cleanedId !== discussion.article_id) {
            const { count: countCleaned, error: errorCleaned } = await supabaseAdmin
              .from('comments')
              .select('*', { count: 'exact', head: true })
              .ilike('article_id', `%${cleanedId}%`);
            
            if (!errorCleaned && countCleaned) {
              actualCommentCount = countCleaned;
            }
          }
        }
        
        // If still 0, use stored count (but log for debugging)
        if (actualCommentCount === 0 && (discussion.comment_count || 0) > 0) {
          if (dbg) {
            console.log(
              `[Comment Count] Using stored count for article ${discussion.article_id}: ${discussion.comment_count}`
            );
          }
          actualCommentCount = discussion.comment_count || 0;
        }
        
        return {
          ...updatedDiscussion,
          comment_count: actualCommentCount
        };
      })
    );

    const clerkAuthorIds = Array.from(
      new Set(
        discussionsWithCommentCounts
          .map((d) => d.user_id)
          .filter((id): id is string => !!id && isClerkUserId(id))
      )
    );
    const authorImageByUserId = new Map<string, string>();
    await Promise.all(
      clerkAuthorIds.map(async (uid) => {
        try {
          const cu = await clerkClient.users.getUser(uid);
          if (cu.imageUrl) authorImageByUserId.set(uid, cu.imageUrl);
        } catch {
          /* ignore */
        }
      })
    );

    const discussionsWithAvatars = discussionsWithCommentCounts.map((d) => ({
      ...d,
      authorImageUrl:
        d.user_id && isClerkUserId(d.user_id)
          ? authorImageByUserId.get(d.user_id) ?? null
          : null,
    }));

    return NextResponse.json({
      success: true,
      discussions: discussionsWithAvatars
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}


export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    let authorName = 'Anonymous';

    try {
      const requestAuth = getAuth(request);
      if (requestAuth?.userId) {
        userId = requestAuth.userId;
        try {
          const clerkUser = await clerkClient.users.getUser(requestAuth.userId);
          authorName = clerkUser.username ||
                      clerkUser.firstName ||
                      clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] ||
                      'Anonymous';
        } catch (clerkError) {
          authorName = 'Anonymous';
        }
      }
    } catch (authError) {
    }

    if (!userId) {
      try {
        const user = await currentUser();
        if (user?.id) {
          userId = user.id;
          authorName = user.username ||
                      user.firstName ||
                      user.emailAddresses?.[0]?.emailAddress?.split('@')[0] ||
                      'Anonymous';
        }
      } catch (authError) {
      }
    }

    if (!userId) {
      try {
        const authResult = await auth();
        if (authResult?.userId) {
          userId = authResult.userId;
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
      } catch (authError) {
      }
    }

    const body = await request.json();
    const { title, content, articleId, type, persistentUserId, articleSource } = body;

    if (!userId) {
      if (persistentUserId) {
        userId = persistentUserId;
        authorName = 'Anonymous User';
      } else {
        const userAgent = request.headers.get('user-agent') || '';
        const acceptLanguage = request.headers.get('accept-language') || '';
        const acceptEncoding = request.headers.get('accept-encoding') || '';
        const browserFingerprint = `${userAgent.slice(0, 50)}-${acceptLanguage.slice(0, 20)}-${acceptEncoding.slice(0, 20)}`;
        const fingerprintHash = Buffer.from(browserFingerprint).toString('base64').slice(0, 16);
        userId = `temp-${fingerprintHash}-${Math.floor(Date.now() / (1000 * 60 * 60 * 24))}`;
        authorName = 'Anonymous User';
      }
    }

    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content are required' }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    if (articleId) {
      const { data: existingDiscussion } = await supabase
        .from('user_discussions')
        .select('*')
        .eq('article_id', articleId)
        .eq('type', 'user')
        .single();

      if (existingDiscussion) {
        return NextResponse.json({
          success: true,
          discussion: existingDiscussion,
          message: 'Discussion already exists for this article'
        });
      }
    }

    const discussionAuthor = articleSource || authorName;

    const newDiscussion = {
      title,
      content,
      author: discussionAuthor,
      user_id: userId,
      article_id: articleId || null,
      type: articleId ? 'user' : (type === 'ARTICLE' ? 'user' : (type || 'user')),
      upvotes: 0,
      downvotes: 0
    };

    const { data: savedDiscussion, error } = await supabase
      .from('user_discussions')
      .insert([newDiscussion])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: 'Failed to save discussion' }, { status: 500 });
    }

    if (isClerkUserId(userId)) {
      await xpAwardActivity(userId, 'CREATE_DISCUSSION');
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
    let userId: string | null = null;

    try {
      const requestAuth = getAuth(request);
      if (requestAuth?.userId) {
        userId = requestAuth.userId;
      }
    } catch (authError) {
    }

    if (!userId) {
      try {
        const user = await currentUser();
        if (user?.id) {
          userId = user.id;
        }
      } catch (authError) {
      }
    }

    if (!userId) {
      try {
        const authResult = await auth();
        if (authResult?.userId) {
          userId = authResult.userId;
        }
      } catch (authError) {
      }
    }

    const body = await request.json();
    const { discussionId, persistentUserId } = body;

    if (!userId) {
      if (persistentUserId) {
        userId = persistentUserId;
      } else {
        const userAgent = request.headers.get('user-agent') || '';
        const acceptLanguage = request.headers.get('accept-language') || '';
        const acceptEncoding = request.headers.get('accept-encoding') || '';
        const browserFingerprint = `${userAgent.slice(0, 50)}-${acceptLanguage.slice(0, 20)}-${acceptEncoding.slice(0, 20)}`;
        const fingerprintHash = Buffer.from(browserFingerprint).toString('base64').slice(0, 16);
        userId = `temp-${fingerprintHash}-${Math.floor(Date.now() / (1000 * 60 * 60 * 24))}`;
      }
    }

    if (!discussionId) {
      return NextResponse.json({ error: 'Discussion ID is required' }, { status: 400 });
    }

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    try {
      const { data: existingDiscussion } = await supabaseAdmin
        .from('user_discussions')
        .select('id, user_id')
        .eq('id', discussionId)
        .single();

      if (!existingDiscussion) {
        return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
      }

      if (userId !== 'auth-bypass-user') {
        const isCurrentUserTemporary = typeof userId === 'string' && (userId.startsWith('user-') || userId.startsWith('temp-'));
        const discussionUserId = existingDiscussion.user_id || '';
        const isDiscussionUserTemporary = typeof discussionUserId === 'string' && (discussionUserId.startsWith('user-') || discussionUserId.startsWith('temp-'));

        if (discussionUserId !== userId && !(isCurrentUserTemporary && isDiscussionUserTemporary)) {
          return NextResponse.json({ error: 'Discussion not found or not owned by user' }, { status: 404 });
        }
      }
    } catch (dbError) {
      return NextResponse.json({ error: 'Database error during discussion check' }, { status: 500 });
    }

    await supabaseAdmin
      .from('user_discussion_replies')
      .delete()
      .eq('discussion_id', discussionId);

    await supabaseAdmin
      .from('discussion_participants')
      .delete()
      .eq('discussion_id', discussionId);

    await supabaseAdmin
      .from('private_discussion_members')
      .delete()
      .eq('discussion_id', discussionId);

    const { error: deleteError } = await supabaseAdmin
      .from('user_discussions')
      .delete()
      .eq('id', discussionId);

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
