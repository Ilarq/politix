import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';
import { auth } from '@clerk/nextjs/server';
import { xpPostArgument, isClerkUserId } from '@/lib/server-xp';

export async function POST(
  request: NextRequest,
  { params }: { params: { replyingTo: string } }
) {
  try {
    const { replyingTo } = params;
    const body = await request.json();
    const content = body.content || body.text || body.message;
    const author = body.author || body.username || 'Anonymous';
    const politicalAffiliation = body.politicalAffiliation || null;
    let clerkUserId: string | null = null;
    try {
      const { userId: authId } = await auth();
      clerkUserId = authId ?? null;
    } catch {
      clerkUserId = null;
    }
    const userId =
      clerkUserId ||
      (isClerkUserId(body.userId) ? body.userId : null) ||
      `user-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

    if (!content) {
      return NextResponse.json({ 
        error: 'Content is required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // First, find the parent comment to get its article_id and author
    const { data: parentComment, error: parentError } = await supabase
      .from('comments')
      .select('id, article_id, author')
      .eq('id', replyingTo)
      .single();

    if (parentError || !parentComment) {
      return NextResponse.json({ 
        error: 'Parent comment not found' 
      }, { status: 404 });
    }

    // Generate a UUID for the reply
    const hash = crypto.createHash('md5').update(`reply-${Date.now()}-${Math.random()}`).digest('hex');
    const replyId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;

    // Create the reply in the database
    const { data: newReply, error: insertError } = await supabase
      .from('comments')
      .insert({
        id: replyId,
        article_id: parentComment.article_id,
        parent_id: replyingTo, // This makes it a reply
        content: content,
        author: `${author}|${politicalAffiliation || 'none'}`, // Store political affiliation with author
        upvotes: 0,
        downvotes: 0,
        user_id: userId // Add user_id for delete functionality
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ 
        error: 'Failed to create reply' 
      }, { status: 500 });
    }

    await xpPostArgument(clerkUserId);

    return NextResponse.json({ 
      success: true, 
      reply: {
        id: newReply.id,
        content: newReply.content,
        replyingTo: replyingTo,
        author: newReply.author,
        userId: userId, // Include userId in response
        upvotes: newReply.upvotes,
        downvotes: newReply.downvotes,
        created_at: newReply.created_at,
        createdAt: newReply.created_at, // Add both formats for compatibility
        timestamp: newReply.created_at,
        replies: [],
        user: {
          politicalAffiliation: politicalAffiliation
        },
        parent: {
          id: parentComment.id,
          author: parentComment.author
        }
      }
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
