import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { clerkClient, auth } from '@clerk/nextjs/server';
import crypto from 'crypto';
import { xpPostArgument } from '@/lib/server-xp';
import { enforceRateLimit } from '@/lib/api-security';

export async function GET(
  request: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const rl = enforceRateLimit(request, {
      routeId: 'comments-get',
      max: 120,
      windowMs: 60_000,
    });
    if (rl) return rl;

    const { postId } = params;
    
      if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Generate UUID for the article_id (same as we do for articles)
    const hash = crypto.createHash('md5').update(postId).digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;

    // Fetch all comments for this article (including replies)
    const { data: comments, error } = await supabase
      .from('comments')
      .select('*')
      .eq('article_id', uuidArticleId)
      .order('created_at', { ascending: true });

    // Also verify votes from comment_votes table match the stored counts
    // This ensures seeded votes are properly displayed
    if (comments && comments.length > 0) {
      for (const comment of comments) {
        const { data: voteData } = await supabase
          .from('comment_votes')
          .select('vote_type')
          .eq('comment_id', comment.id);
        
        if (voteData) {
          const actualUpvotes = voteData.filter(v => v.vote_type === 1).length;
          const actualDownvotes = voteData.filter(v => v.vote_type === -1).length;
          
          // If stored counts don't match actual votes, update them
          if (comment.upvotes !== actualUpvotes || comment.downvotes !== actualDownvotes) {
            await supabase
              .from('comments')
              .update({ upvotes: actualUpvotes, downvotes: actualDownvotes })
              .eq('id', comment.id);
            
            // Update the comment object for this response
            comment.upvotes = actualUpvotes;
            comment.downvotes = actualDownvotes;
          }
        }
      }
    }

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
    }

    // Structure comments with nested replies
    const structuredComments = await structureCommentsWithReplies(comments || []);
    
    return NextResponse.json({ 
      success: true, 
      comments: structuredComments 
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { postId } = params;

    let clerkUserId: string | null = null;
    try {
      const { userId } = await auth();
      clerkUserId = userId ?? null;
    } catch {
      clerkUserId = null;
    }

    const rl = enforceRateLimit(request, {
      routeId: 'comments-post',
      max: clerkUserId ? 80 : 35,
      windowMs: 60_000,
      userId: clerkUserId,
    });
    if (rl) return rl;

    const body = await request.json();
    
    // Handle different request formats
    const content = body.content || body.text || body.message;
    const author = body.author || body.username || 'Anonymous';
    const politicalAffiliation = body.politicalAffiliation || null;
    
    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Generate UUID for the article_id
    const hash = crypto.createHash('md5').update(postId).digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;

    // Ensure the article exists in the articles table
    const { error: upsertError } = await supabase
      .from('articles')
      .upsert({
        id: uuidArticleId,
        title: `Discussion for ${postId}`,
        content: `Discussion thread for ${postId}`,
        source: 'Politix',
        url: `#${postId}`,
        published_at: new Date().toISOString()
      });

    if (upsertError) {
    }

    // Generate UUID for the comment
    const commentHash = crypto.createHash('md5').update(`comment-${Date.now()}-${Math.random()}`).digest('hex');
    const commentId = `${commentHash.substring(0, 8)}-${commentHash.substring(8, 12)}-${commentHash.substring(12, 16)}-${commentHash.substring(16, 20)}-${commentHash.substring(20, 32)}`;
    
    const insertPayload: Record<string, unknown> = {
      id: commentId,
      article_id: uuidArticleId,
      content,
      author: `${author}|${politicalAffiliation || 'none'}`, // Store political affiliation with author
      upvotes: 0,
      downvotes: 0,
    };
    if (clerkUserId) {
      insertPayload.user_id = clerkUserId;
    }

    // Create new comment
    const { data: newComment, error: insertError } = await supabase
      .from('comments')
      .insert(insertPayload)
      .select()
      .single();
    
    if (insertError) {
      return NextResponse.json({ error: 'Failed to create comment' }, { status: 500 });
    }

    await xpPostArgument(clerkUserId);

    let authorImageUrl: string | null = null;
    if (clerkUserId) {
      try {
        const u = await clerkClient.users.getUser(clerkUserId);
        authorImageUrl = u.imageUrl ?? null;
      } catch {
        authorImageUrl = null;
      }
    }

    return NextResponse.json({ 
      success: true, 
      comment: {
        id: newComment.id,
        article_id: postId,
        content: newComment.content,
        author: newComment.author,
        upvotes: newComment.upvotes,
        downvotes: newComment.downvotes,
        created_at: newComment.created_at,
        createdAt: newComment.created_at,
        timestamp: newComment.created_at,
        replies: [],
        authorImageUrl,
        user: {
          politicalAffiliation: politicalAffiliation
        },
        userId: clerkUserId,
      }
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Helper function to structure comments with nested replies
async function structureCommentsWithReplies(comments: any[]): Promise<any[]> {
  // Create a map of all comments by ID
  const commentMap = new Map();
  
  // Get unique user IDs from comments
  const userIds = Array.from(
    new Set(
      comments
        .map((comment) => comment.user_id)
        .filter(Boolean)
        .map((id: string) => String(id).trim())
    )
  );
  
  // Fetch referral counts for all users in one query
  const referralMap = new Map();
  if (userIds.length > 0 && supabase) {
    const { data: referrals } = await supabase
      .from('user_referrals')
      .select('user_id, referral_count')
      .in('user_id', userIds);
    
    if (referrals) {
      referrals.forEach(ref => {
        referralMap.set(ref.user_id, ref.referral_count || 0);
      });
    }
  }
  
  const userMap = new Map<string, { username: string; imageUrl: string | null }>();

  const clerkUserIds = Array.from(
    new Set(
      userIds
        .map((id) => String(id).trim())
        .filter((id) => id.startsWith('user_'))
    )
  );

  const chunk = <T,>(arr: T[], size: number) => {
    const out: T[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
  };

  for (const batch of chunk(clerkUserIds, 100)) {
    try {
      const res = await clerkClient.users.getUserList({ userId: batch });
      const list = (
        Array.isArray(res) ? res : (res as { data?: unknown[] }).data ?? []
      ) as Array<{
        id: string;
        imageUrl?: string | null;
        username?: string | null;
        firstName?: string | null;
        emailAddresses?: Array<{ emailAddress: string }>;
      }>;
      for (const clerkUser of list) {
        const currentUsername =
          clerkUser.username ||
          clerkUser.firstName ||
          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] ||
          'Anonymous';
        userMap.set(clerkUser.id, {
          username: currentUsername,
          imageUrl: clerkUser.imageUrl ?? null,
        });
      }
    } catch {
      await Promise.all(
        batch.map(async (userId) => {
          try {
            const clerkUser = await clerkClient.users.getUser(userId);
            const currentUsername =
              clerkUser.username ||
              clerkUser.firstName ||
              clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] ||
              'Anonymous';
            userMap.set(userId, {
              username: currentUsername,
              imageUrl: clerkUser.imageUrl ?? null,
            });
          } catch {
            userMap.set(userId, { username: 'Anonymous', imageUrl: null });
          }
        })
      );
    }
  }
  
  comments.forEach(comment => {
    // Parse author field to extract political affiliation
    const authorParts = comment.author.split('|');
    const authorName = authorParts[0];
    const politicalAffiliation = authorParts[1] && authorParts[1] !== 'none' ? authorParts[1] : null;
    
    // Clean up author name - remove any trailing "|none" or similar
    const cleanAuthorName = authorName.replace(/\|\w+$/, '');
    
    const uid = comment.user_id ? String(comment.user_id).trim() : '';
    const clerkProfile = uid && userMap.has(uid) ? userMap.get(uid)! : null;
    const displayName = clerkProfile ? clerkProfile.username : cleanAuthorName;
    const authorImageUrl = clerkProfile?.imageUrl ?? null;

    commentMap.set(comment.id, {
      id: comment.id,
      article_id: comment.article_id,
      content: comment.content,
      author: displayName,
      upvotes: comment.upvotes,
      downvotes: comment.downvotes,
      created_at: comment.created_at,
      createdAt: comment.created_at,
      timestamp: comment.created_at,
      replies: [],
      parent_id: comment.parent_id,
      userId: uid || null,
      authorImageUrl,
      user: {
        politicalAffiliation: politicalAffiliation,
        referralCount: uid ? referralMap.get(uid) || 0 : 0
      }
    });
  });

  // Build the tree structure recursively
  const rootComments: any[] = [];
  
  comments.forEach(comment => {
    const commentObj = commentMap.get(comment.id);
    
    if (comment.parent_id) {
      // This is a reply, add it to its parent's replies array
      const parent = commentMap.get(comment.parent_id);
      if (parent) {
        // Add parent information to the reply
        commentObj.parent = {
          id: parent.id,
          author: parent.author
        };
        parent.replies.push(commentObj);
      }
    } else {
      // This is a root comment
      rootComments.push(commentObj);
    }
  });

  // Sort replies by creation time within each level
  function sortRepliesRecursively(comment: any) {
    if (comment.replies && comment.replies.length > 0) {
      comment.replies.sort((a: any, b: any) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      // Recursively sort nested replies
      comment.replies.forEach(sortRepliesRecursively);
    }
  }

  // Sort all root comments and their nested replies
  rootComments.forEach(sortRepliesRecursively);

  return rootComments;
}