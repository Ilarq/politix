import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export async function POST(
  request: NextRequest,
  { params }: { params: { replyingTo: string } }
) {
  try {
    const { replyingTo } = params;
    const body = await request.json();
    const content = body.content || body.text || body.message;
    const author = body.author || body.username || 'Anonymous';
    
    console.log('Reply creation request body:', body);
    console.log('Extracted author:', author);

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
      console.error('Error finding parent comment:', parentError);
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
        author: author,
        upvotes: 0,
        downvotes: 0
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error creating reply:', insertError);
      return NextResponse.json({ 
        error: 'Failed to create reply' 
      }, { status: 500 });
    }

    console.log(`Created reply ${replyId} for parent comment ${replyingTo}`);

           return NextResponse.json({ 
             success: true, 
             reply: {
               id: newReply.id,
               content: newReply.content,
               replyingTo: replyingTo,
               author: newReply.author,
               upvotes: newReply.upvotes,
               downvotes: newReply.downvotes,
               created_at: newReply.created_at,
               createdAt: newReply.created_at, // Add both formats for compatibility
               timestamp: newReply.created_at,
               replies: [],
               parent: {
                 id: parentComment.id,
                 author: parentComment.author
               }
             }
           });
  } catch (error) {
    console.error('Error creating reply:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
