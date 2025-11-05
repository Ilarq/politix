import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

export async function POST(request: NextRequest) {
  try {
    
    const body = await request.json();
    const { content, discussionId, parentReplyId, politicalAffiliation, username, userId } = body;


    if (!content || !discussionId) {
      return NextResponse.json({ error: 'Content and discussion ID are required' }, { status: 400 });
    }

    // Use the userId provided by the frontend, or generate one if not provided
    const authorName = username || 'Anonymous';
    const finalUserId = userId || `user-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;


    // Use the fetched author name or fallback to Anonymous
    const userPoliticalAffiliation = politicalAffiliation || 'Not Affiliated';

    // Insert the reply
    const { data: reply, error } = await supabase
      .from('user_discussion_replies')
      .insert({
        discussion_id: discussionId,
        user_id: finalUserId,
        content: content,
        author: authorName,
        political_affiliation: userPoliticalAffiliation,
        parent_reply_id: parentReplyId || null,
        upvotes: 0,
        downvotes: 0
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: 'Failed to save reply', details: error.message }, { status: 500 });
    }


    // Update the comment count in the parent discussion
    // First get the current count
    const { data: discussion, error: fetchError } = await supabase
      .from('user_discussions')
      .select('comment_count')
      .eq('id', discussionId)
      .single();

    if (!fetchError && discussion) {
      const newCount = (discussion.comment_count || 0) + 1;
      const { error: updateError } = await supabase
        .from('user_discussions')
        .update({ comment_count: newCount })
        .eq('id', discussionId);

      if (updateError) {
      }
    }

    // Format the response
    const formattedReply = {
      id: reply.id,
      content: reply.content,
      author: reply.author,
      userId: finalUserId, // Use the finalUserId for consistency
      discussion_id: reply.discussion_id,
      parent_reply_id: reply.parent_reply_id,
      created_at: reply.created_at,
      createdAt: reply.created_at,
      timestamp: reply.created_at,
      upvotes: reply.upvotes,
      downvotes: reply.downvotes,
      replies: [],
      user: {
        username: reply.author,
        politicalAffiliation: userPoliticalAffiliation
      }
    };

    return NextResponse.json({ success: true, reply: formattedReply });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const discussionId = searchParams.get('discussionId');

    if (!discussionId) {
      return NextResponse.json({ error: 'Discussion ID is required' }, { status: 400 });
    }

    // Fetch replies for the discussion
    const { data: replies, error } = await supabase
      .from('user_discussion_replies')
      .select('*')
      .eq('discussion_id', discussionId)
      .order('created_at', { ascending: true });

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch replies' }, { status: 500 });
    }

    // Get unique user IDs from replies (only real users, skip fake users)
    const userIds = Array.from(new Set(replies.map(reply => reply.user_id).filter(Boolean).filter(id => !id.startsWith('fake-'))));
    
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
    
    // Fetch current usernames from Clerk (only for real users)
    const userMap = new Map();
    for (const userId of userIds) {
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        const currentUsername = clerkUser.username || 
                              clerkUser.firstName || 
                              clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                              'Anonymous';
        userMap.set(userId, currentUsername);
      } catch (error) {
        userMap.set(userId, 'Anonymous');
      }
    }

    // Format the replies using current usernames from Clerk (or stored name for fake users)
    const formattedReplies = replies.map((reply) => {
      // For fake users, always use the stored author name from the database
      if (reply.user_id && reply.user_id.startsWith('fake-')) {
        let authorName = reply.author || 'Anonymous';
        // Fix undefined usernames
        if (!authorName || authorName === 'undefined' || authorName.startsWith('undefined')) {
          authorName = 'Anonymous';
          // Optionally update the database (async, non-blocking)
          Promise.resolve(supabase
            .from('user_discussion_replies')
            .update({ author: 'Anonymous' })
            .eq('id', reply.id))
        }
        
        return {
          id: reply.id,
          content: reply.content,
          author: authorName,
          userId: reply.user_id,
          discussion_id: reply.discussion_id,
          parent_reply_id: reply.parent_reply_id,
          created_at: reply.created_at,
          createdAt: reply.created_at,
          timestamp: reply.created_at,
          upvotes: reply.upvotes,
          downvotes: reply.downvotes,
          replies: [],
          user: {
            username: authorName,
            politicalAffiliation: reply.political_affiliation || 'Not Affiliated',
            referralCount: 0 // Fake users don't have referrals
          }
        };
      }
      
      // Use current username from Clerk if available, otherwise use stored name
      let authorName = reply.user_id && userMap.has(reply.user_id) 
        ? userMap.get(reply.user_id) 
        : (reply.author || 'Anonymous');
      
      // Fix undefined usernames
      if (!authorName || authorName === 'undefined' || authorName.startsWith('undefined')) {
        authorName = 'Anonymous';
        // Optionally update the database (async, non-blocking)
        Promise.resolve(supabase
          .from('user_discussion_replies')
          .update({ author: 'Anonymous' })
          .eq('id', reply.id))
      }
      
      return {
        id: reply.id,
        content: reply.content,
        author: authorName,
        userId: reply.user_id,
        discussion_id: reply.discussion_id,
        parent_reply_id: reply.parent_reply_id,
        created_at: reply.created_at,
        createdAt: reply.created_at,
        timestamp: reply.created_at,
        upvotes: reply.upvotes,
        downvotes: reply.downvotes,
        replies: [],
        user: {
          username: authorName,
          politicalAffiliation: reply.political_affiliation || 'Not Affiliated',
          referralCount: reply.user_id ? (referralMap.get(reply.user_id) || 0) : 0
        }
      };
    });

    return NextResponse.json({ success: true, replies: formattedReplies });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const replyId = searchParams.get('replyId');
    const userId = searchParams.get('userId');

    if (!replyId) {
      return NextResponse.json({ error: 'Reply ID is required' }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    // First, check if the reply exists and belongs to the user
    const { data: reply, error: fetchError } = await supabase
      .from('user_discussion_replies')
      .select('*')
      .eq('id', replyId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !reply) {
      return NextResponse.json({ error: 'Reply not found or not authorized' }, { status: 404 });
    }

    // Delete the reply (this will also cascade delete any nested replies due to the foreign key constraint)
    const { error: deleteError } = await supabase
      .from('user_discussion_replies')
      .delete()
      .eq('id', replyId);

    if (deleteError) {
      return NextResponse.json({ error: 'Failed to delete reply' }, { status: 500 });
    }

    // Update the comment count in the parent discussion
    const { data: discussion, error: fetchDiscussionError } = await supabase
      .from('user_discussions')
      .select('comment_count')
      .eq('id', reply.discussion_id)
      .single();

    if (!fetchDiscussionError && discussion) {
      const newCount = Math.max((discussion.comment_count || 0) - 1, 0);
      const { error: updateError } = await supabase
        .from('user_discussions')
        .update({ comment_count: newCount })
        .eq('id', reply.discussion_id);

      if (updateError) {
      }
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}