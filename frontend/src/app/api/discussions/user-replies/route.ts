import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient } from '@clerk/nextjs/server';
import crypto from 'crypto';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    // Try to get user ID from Clerk
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User Discussion Reply API - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available, using fallback approach:', authError);
    }
    
    // If no user ID, use a temporary user ID for testing
    if (!userId) {
      const hash = crypto.createHash('md5').update(`temp-user-${Date.now()}`).digest('hex');
      userId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-4${hash.substring(12, 15)}-8${hash.substring(15, 18)}-${hash.substring(18, 30)}`;
      console.log('Using temporary user ID for reply:', userId);
    }

    const body = await request.json();
    const { content, discussionId, parentReplyId, author } = body;
    
    console.log('User Discussion Reply API - Request body:', { content, discussionId, parentReplyId, userId });
    
    if (!content || !content.trim()) {
      return NextResponse.json({ 
        error: 'Content is required' 
      }, { status: 400 });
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
    const { data: discussion, error: discussionError } = await supabase
      .from('user_discussions')
      .select('id, title, user_id')
      .eq('id', discussionId)
      .single();

    if (discussionError || !discussion) {
      console.error('Error finding discussion:', discussionError);
      return NextResponse.json({ 
        error: 'Discussion not found' 
      }, { status: 404 });
    }

    // Get user information for the author field
    let authorName = author || 'Anonymous';
    
    // If no author provided from frontend, try to get from Clerk
    if (!authorName || authorName === 'Anonymous') {
      try {
        const { user } = await auth();
        if (user) {
          authorName = user.username || user.firstName || user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 'Anonymous';
        }
      } catch (authError) {
        console.log('Could not get user info for author name, using default');
      }
    }

    // Generate a UUID for the reply
    const hash = crypto.createHash('md5').update(`user-reply-${Date.now()}-${Math.random()}`).digest('hex');
    const replyId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;

    // Create the reply in the user_discussion_replies table
    const newReply = {
      id: replyId,
      discussion_id: discussionId,
      user_id: userId,
      content: content.trim(),
      author: authorName,
      parent_reply_id: parentReplyId || null, // For nested replies
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0
    };

    console.log('Creating user discussion reply:', newReply);

    // Try to create the table using a different approach
    // First, let's try to insert directly and handle the error if table doesn't exist

    // Insert the reply
    const { data: savedReply, error: insertError } = await supabase
      .from('user_discussion_replies')
      .insert([newReply])
      .select()
      .single();

    if (insertError) {
      console.error('Error saving user discussion reply:', insertError);
      console.error('Insert error details:', {
        message: insertError.message,
        details: insertError.details,
        hint: insertError.hint,
        code: insertError.code
      });
      
      // If the table doesn't exist, provide a more helpful error message
      if (insertError.code === '42P01' || insertError.code === 'PGRST205') {
        return NextResponse.json({ 
          error: 'Replies table not set up yet. Please run the SQL script to create the user_discussion_replies table.',
          instructions: 'Go to your Supabase dashboard > SQL Editor and run the contents of create-user-discussion-replies-table.sql'
        }, { status: 500 });
      }
      
      return NextResponse.json({ 
        error: 'Failed to save reply',
        details: insertError.message 
      }, { status: 500 });
    }

    console.log('Successfully saved user discussion reply:', savedReply);

    // Update the discussion's comment count
    try {
      // Count total replies for this discussion
      const { data: allReplies, error: countError } = await supabase
        .from('user_discussion_replies')
        .select('id')
        .eq('discussion_id', discussionId);

      if (!countError && allReplies) {
        const totalReplies = allReplies.length;
        
        // Update the discussion's comment_count
        const { error: updateError } = await supabase
          .from('user_discussions')
          .update({ comment_count: totalReplies })
          .eq('id', discussionId);

        if (updateError) {
          console.error('Error updating discussion comment count:', updateError);
        } else {
          console.log(`Updated discussion ${discussionId} comment count to ${totalReplies}`);
        }
      }
    } catch (error) {
      console.error('Error updating comment count:', error);
    }

    return NextResponse.json({ 
      success: true, 
      reply: {
        id: savedReply.id,
        content: savedReply.content,
        author: savedReply.author,
        discussion_id: savedReply.discussion_id,
        parent_reply_id: savedReply.parent_reply_id,
        created_at: savedReply.created_at,
        createdAt: savedReply.created_at, // Add both formats for compatibility
        timestamp: savedReply.created_at,
        upvotes: savedReply.upvotes,
        downvotes: savedReply.downvotes,
        replies: [], // Empty array for new replies
        user: {
          politicalAffiliation: 'Not Affiliated' // Default for now
        }
      }
    });
  } catch (error) {
    console.error('Error creating user discussion reply:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const discussionId = searchParams.get('discussionId');
    
    if (!discussionId) {
      return NextResponse.json({ 
        error: 'Discussion ID is required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Fetch all replies for this discussion
    const { data: replies, error } = await supabase
      .from('user_discussion_replies')
      .select('*')
      .eq('discussion_id', discussionId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching user discussion replies:', error);
      return NextResponse.json({ error: 'Failed to fetch replies' }, { status: 500 });
    }

    // Structure replies with nested hierarchy
    const structuredReplies = structureRepliesWithHierarchy(replies || []);
    
    return NextResponse.json({ 
      success: true, 
      replies: structuredReplies 
    });
  } catch (error) {
    console.error('Error fetching user discussion replies:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function structureRepliesWithHierarchy(replies: any[]): any[] {
  const replyMap = new Map();
  const rootReplies: any[] = [];

  // First pass: create map of all replies
  replies.forEach(reply => {
    const structuredReply = {
      id: reply.id,
      content: reply.content,
      author: reply.author,
      discussion_id: reply.discussion_id,
      parent_reply_id: reply.parent_reply_id,
      created_at: reply.created_at,
      createdAt: reply.created_at,
      timestamp: reply.created_at,
      upvotes: reply.upvotes,
      downvotes: reply.downvotes,
      replies: [],
      user: {
        politicalAffiliation: 'Not Affiliated'
      }
    };
    
    replyMap.set(reply.id, structuredReply);
  });

  // Second pass: build hierarchy
  replies.forEach(reply => {
    const structuredReply = replyMap.get(reply.id);
    
    if (reply.parent_reply_id) {
      // This is a nested reply
      const parent = replyMap.get(reply.parent_reply_id);
      if (parent) {
        parent.replies.push(structuredReply);
      }
    } else {
      // This is a root-level reply
      rootReplies.push(structuredReply);
    }
  });

  return rootReplies;
}
