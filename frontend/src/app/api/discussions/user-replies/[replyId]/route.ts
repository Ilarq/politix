import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient } from '@clerk/nextjs/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function DELETE(
  request: NextRequest,
  { params }: { params: { replyId: string } }
) {
  try {
    console.log('=== DELETE USER REPLY API ===');
    
    const { replyId } = params;
    
    // Get user ID from Clerk authentication
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('User Reply DELETE - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available for user reply DELETE:', authError);
      return NextResponse.json({ error: 'Authentication required to delete reply' }, { status: 401 });
    }

    if (!userId) {
      console.log('No Clerk auth available for user reply DELETE');
      return NextResponse.json({ error: 'Authentication required to delete reply' }, { status: 401 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    console.log('User Reply DELETE - Request params:', { replyId, userId });
    
    if (!replyId) {
      return NextResponse.json({ 
        error: 'Reply ID is required' 
      }, { status: 400 });
    }

    // First, get the reply to verify ownership
    const { data: reply, error: fetchError } = await supabase
      .from('user_discussion_replies')
      .select('*')
      .eq('id', replyId)
      .single();

    if (fetchError || !reply) {
      console.error('Error fetching reply for deletion:', fetchError);
      return NextResponse.json({ error: 'Reply not found' }, { status: 404 });
    }

    // Verify ownership - either by user_id match or by author name
    let canDelete = false;
    
    console.log('=== DELETE REPLY AUTHORIZATION DEBUG ===');
    console.log('Reply data:', {
      id: reply.id,
      user_id: reply.user_id,
      author: reply.author,
      content: reply.content
    });
    console.log('Current user ID:', userId);
    
    if (userId) {
      // Check if user_id matches (for new posts with Clerk IDs)
      canDelete = reply.user_id === userId;
      console.log('Level 1 - user_id match:', { 
        replyUserId: reply.user_id, 
        currentUserId: userId, 
        match: canDelete 
      });
    }
    
    if (!canDelete && userId) {
      // Try to get user info from Clerk to match by author name
      try {
        console.log('Level 2 - Attempting to get Clerk user info for:', userId);
        const clerkUser = await clerkClient.users.getUser(userId);
        const authorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0];
        
        console.log('Clerk user info:', {
          username: clerkUser.username,
          firstName: clerkUser.firstName,
          email: clerkUser.emailAddresses?.[0]?.emailAddress,
          derivedAuthorName: authorName
        });
        
        canDelete = reply.author === authorName;
        console.log('Level 2 - author name match:', { 
          replyAuthor: reply.author, 
          clerkAuthor: authorName, 
          match: canDelete 
        });
      } catch (clerkError) {
        console.log('Level 2 - Could not get Clerk user info:', clerkError);
        // If we can't get Clerk user info, we can't verify ownership
        canDelete = false;
      }
    }

    // Additional fallback: if we have a Clerk userId but can't match by user_id or author name,
    // and the reply has a custom user_id format, allow deletion if author matches
    if (!canDelete && userId && userId.startsWith('user_') && reply.user_id && reply.user_id.startsWith('user-') && !reply.user_id.startsWith('user_')) {
      console.log('Level 3 - Custom user_id fallback triggered');
      // This is a custom user_id format, try to get user info again
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        const authorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0];
        
        canDelete = reply.author === authorName;
        console.log('Level 3 - Fallback author name match for custom user_id:', { 
          replyAuthor: reply.author, 
          clerkAuthor: authorName, 
          replyUserId: reply.user_id,
          currentUserId: userId,
          match: canDelete 
        });
      } catch (clerkError) {
        console.log('Level 3 - Could not get Clerk user info in fallback:', clerkError);
      }
    }
    
    console.log('Final authorization result:', { canDelete });
    console.log('=== END DELETE REPLY AUTHORIZATION DEBUG ===');

    if (!canDelete) {
      console.log('User not authorized to delete this reply');
      return NextResponse.json({ error: 'Not authorized to delete this reply' }, { status: 403 });
    }

    // PERMANENTLY DELETE the user reply from Supabase
    const { error } = await supabase
      .from('user_discussion_replies')
      .delete()
      .eq('id', replyId);

    console.log('User Reply DELETE - Delete result:', { error });

    if (error) {
      console.error('Error deleting user reply:', error);
      return NextResponse.json({ error: 'Failed to delete reply' }, { status: 500 });
    }

    console.log('User Reply DELETE - Successfully deleted reply:', replyId);

    return NextResponse.json({ 
      success: true, 
      message: 'Reply deleted successfully' 
    });
  } catch (error) {
    console.error('Error deleting user reply:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
