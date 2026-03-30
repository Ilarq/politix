import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, currentUser, getAuth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { discussionId, memberUserId } = body;
    
    if (!discussionId || !memberUserId) {
      return NextResponse.json({ 
        error: 'Discussion ID and member user ID are required' 
      }, { status: 400 });
    }

    // Get user ID for authentication
    let userId = null;
    
    try {
      const authResult = getAuth(request);
      if (authResult?.userId) {
        userId = authResult.userId;
      }
      if (!userId) {
        const user = await currentUser();
        if (user?.id) {
          userId = user.id;
        }
      }
      if (!userId) {
        const authResult = await auth();
        userId = authResult?.userId;
      }
    } catch (authError) {
      // Continue without auth
    }
    
    // Fallback to body parameter
    if (!userId && body.userId && !body.userId.startsWith('anon-') && !body.userId.startsWith('temp-')) {
      userId = body.userId;
    }

    if (!userId || userId.startsWith('anon-')) {
      return NextResponse.json({ 
        error: 'You must be signed in to kick members' 
      }, { status: 401 });
    }

    // Check if discussion exists and is private
    const { data: discussion, error: discussionError } = await supabase
      .from('user_discussions')
      .select('is_private, user_id')
      .eq('id', discussionId)
      .single();

    if (discussionError || !discussion) {
      return NextResponse.json({ 
        error: 'Discussion not found' 
      }, { status: 404 });
    }

    if (!discussion.is_private) {
      return NextResponse.json({ 
        error: 'This is not a private discussion' 
      }, { status: 400 });
    }

    // Check if user is the creator
    if (discussion.user_id !== userId) {
      return NextResponse.json({ 
        error: 'Only the creator can kick members' 
      }, { status: 403 });
    }

    // Prevent creator from kicking themselves
    if (memberUserId === userId) {
      return NextResponse.json({ 
        error: 'You cannot kick yourself' 
      }, { status: 400 });
    }

    // Check if member exists
    const { data: membership, error: membershipError } = await supabase
      .from('private_discussion_members')
      .select('id')
      .eq('discussion_id', discussionId)
      .eq('user_id', memberUserId)
      .single();

    if (membershipError || !membership) {
      return NextResponse.json({ 
        error: 'Member not found in this discussion' 
      }, { status: 404 });
    }

    // Remove member from private discussion
    const { error: kickError } = await supabase
      .from('private_discussion_members')
      .delete()
      .eq('discussion_id', discussionId)
      .eq('user_id', memberUserId);

    if (kickError) {
      return NextResponse.json({ 
        error: 'Failed to kick member',
        details: kickError.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true,
      message: 'Member kicked successfully'
    });

  } catch (error) {
    console.error('Error kicking member:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}






