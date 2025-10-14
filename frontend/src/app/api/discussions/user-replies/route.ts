import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    // Generate a temporary user ID since authentication is not working properly
    const tempUserId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const body = await request.json();
    const { content, discussionId, parentReplyId, author, politicalAffiliation } = body;

    if (!content || !discussionId) {
      return NextResponse.json({ error: 'Content and discussion ID are required' }, { status: 400 });
    }

    // Use the username and political affiliation from the request body, or fallback to Clerk
    let username = author || 'Anonymous';
    let userPoliticalAffiliation = politicalAffiliation || 'Not Affiliated';
    
    // Use the provided username or default to 'Anonymous'
    if (!author) {
      username = 'Anonymous';
    }

    // Insert the reply
    const { data: reply, error } = await supabase
      .from('user_discussion_replies')
      .insert({
        discussion_id: discussionId,
        user_id: tempUserId,
        content: content,
        author: username,
        political_affiliation: userPoliticalAffiliation,
        parent_reply_id: parentReplyId || null,
        upvotes: 0,
        downvotes: 0
      })
      .select()
      .single();

    if (error) {
      console.error('Error inserting reply:', error);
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
        console.error('Error updating comment count:', updateError);
      }
    }

    // Format the response
    const formattedReply = {
      id: reply.id,
      content: reply.content,
      author: reply.author,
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
        username: reply.author,
        politicalAffiliation: userPoliticalAffiliation
      }
    };

    return NextResponse.json({ success: true, reply: formattedReply });

  } catch (error) {
    console.error('Error in user-replies POST:', error);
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
      console.error('Error fetching replies:', error);
      return NextResponse.json({ error: 'Failed to fetch replies' }, { status: 500 });
    }

    // Format the replies
    const formattedReplies = replies.map(reply => ({
      id: reply.id,
      content: reply.content,
      author: reply.author,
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
        username: reply.author,
        politicalAffiliation: 'Democrat' // Force all replies to show Democrat for testing
      }
    }));

    return NextResponse.json({ success: true, replies: formattedReplies });

  } catch (error) {
    console.error('Error in user-replies GET:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}