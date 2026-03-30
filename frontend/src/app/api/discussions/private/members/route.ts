import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, currentUser, getAuth, clerkClient } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

export async function GET(request: NextRequest) {
  try {
    const discussionId = request.nextUrl.searchParams.get('discussionId');
    const queryUserId = request.nextUrl.searchParams.get('userId');

    if (!discussionId) {
      return NextResponse.json({ error: 'Discussion ID is required' }, { status: 400 });
    }

    // Get user ID for access check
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
    
    // Fallback to query parameter
    if (!userId && queryUserId && !queryUserId.startsWith('anon-') && !queryUserId.startsWith('temp-')) {
      userId = queryUserId;
    }

    // Check if discussion is private
    const { data: discussion, error: discussionError } = await supabase
      .from('user_discussions')
      .select('is_private, user_id')
      .eq('id', discussionId)
      .single();

    if (discussionError || !discussion) {
      return NextResponse.json({ error: 'Discussion not found' }, { status: 404 });
    }

    if (!discussion.is_private) {
      return NextResponse.json({ error: 'This is not a private discussion' }, { status: 400 });
    }

    // Check if user has access (creator or member, including guests)
    // Allow guest users (user IDs starting with 'guest-')
    const isGuest = userId && userId.startsWith('guest-');
    
    if (!userId || (userId.startsWith('anon-') && !isGuest)) {
      return NextResponse.json({ error: 'You must be signed in to view members' }, { status: 401 });
    }

    const isCreator = discussion.user_id === userId;
    const { data: memberships } = await supabase
      .from('private_discussion_members')
      .select('id')
      .eq('discussion_id', discussionId)
      .eq('user_id', userId);

    const isMember = memberships && memberships.length > 0;

    if (!isCreator && !isMember) {
      return NextResponse.json({ error: 'You do not have access to this private discussion' }, { status: 403 });
    }

    // Fetch all members (creator + all members from private_discussion_members)
    const members: any[] = [];

    // Add creator - get actual creator's username from Clerk, not from author field
    if (discussion.user_id && !discussion.user_id.startsWith('guest-') && !discussion.user_id.startsWith('anon-')) {
      try {
        // Get creator's username from Clerk
        const clerkUser = await clerkClient.users.getUser(discussion.user_id);
        let creatorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                         'Unknown';
        
        let creatorAffiliation: string | null = null;
        
        // Get affiliation from Clerk metadata
        if (clerkUser.publicMetadata?.politicalAffiliation) {
          const affiliation = clerkUser.publicMetadata.politicalAffiliation as string;
          if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation.trim() !== '') {
            creatorAffiliation = affiliation;
          }
        }

        // Also check Supabase user_preferences as fallback
        if (!creatorAffiliation) {
          const { data: preferences } = await supabase
            .from('user_preferences')
            .select('political_affiliation')
            .eq('user_id', discussion.user_id)
            .single();
          
          if (preferences?.political_affiliation && 
              preferences.political_affiliation !== 'Not Affiliated' && 
              preferences.political_affiliation !== 'none') {
            creatorAffiliation = preferences.political_affiliation;
          }
        }

        members.push({
          user_id: discussion.user_id,
          username: creatorName,
          politicalAffiliation: creatorAffiliation,
          isCreator: true,
          joined_at: null // Creator doesn't have a joined_at
        });
      } catch (clerkError) {
        console.error('Error fetching creator from Clerk:', clerkError);
        // Fallback: use a generic name if Clerk lookup fails
        members.push({
          user_id: discussion.user_id,
          username: 'Unknown',
          politicalAffiliation: null,
          isCreator: true,
          joined_at: null
        });
      }
    }

    // Fetch all members from private_discussion_members (including guests)
    const { data: memberRows, error: membersError } = await supabase
      .from('private_discussion_members')
      .select('user_id, joined_at, guest_username')
      .eq('discussion_id', discussionId)
      .order('joined_at', { ascending: true });

    if (membersError) {
      console.error('Error fetching members:', membersError);
    } else if (memberRows) {
      // Get unique user IDs (excluding creator)
      const memberUserIds = memberRows
        .map(m => m.user_id)
        .filter(id => id !== discussion.user_id);

      // Process each member
      for (const memberUserId of memberUserIds) {
        const memberRow = memberRows.find(m => m.user_id === memberUserId);
        
        // Check if this is a guest user
        if (memberUserId.startsWith('guest-')) {
          // For guest users, use the guest_username from the database
          const guestUsername = memberRow?.guest_username || 'Guest';
          members.push({
            user_id: memberUserId,
            username: guestUsername,
            politicalAffiliation: null,
            isCreator: false,
            joined_at: memberRow?.joined_at
          });
        } else {
          // For regular users, get username from Clerk
          let memberName = 'Unknown';
          let memberAffiliation: string | null = null;
          
          try {
            const clerkUser = await clerkClient.users.getUser(memberUserId);
            memberName = clerkUser.username || 
                        clerkUser.firstName || 
                        clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                        'Unknown';
            
            // Get affiliation from Clerk metadata
            if (clerkUser.publicMetadata?.politicalAffiliation) {
              const affiliation = clerkUser.publicMetadata.politicalAffiliation as string;
              if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation.trim() !== '') {
                memberAffiliation = affiliation;
              }
            }
          } catch (clerkError) {
            console.error(`Error fetching member ${memberUserId} from Clerk:`, clerkError);
            // Fallback: try to get from user_discussions
            const { data: userDiscussion } = await supabase
              .from('user_discussions')
              .select('author, user_id')
              .eq('user_id', memberUserId)
              .order('created_at', { ascending: false })
              .limit(1)
              .single();

            if (userDiscussion) {
              let fallbackName = userDiscussion.author || 'Unknown';
              if (fallbackName.includes('|')) {
                const parts = fallbackName.split('|');
                fallbackName = parts[0];
                memberAffiliation = parts[1] || null;
              }
              memberName = fallbackName;
            }
          }

          // Also check Supabase user_preferences as fallback for affiliation
          if (!memberAffiliation) {
            const { data: preferences } = await supabase
              .from('user_preferences')
              .select('political_affiliation')
              .eq('user_id', memberUserId)
              .single();
            
            if (preferences?.political_affiliation && 
                preferences.political_affiliation !== 'Not Affiliated' && 
                preferences.political_affiliation !== 'none') {
              memberAffiliation = preferences.political_affiliation;
            }
          }

          members.push({
            user_id: memberUserId,
            username: memberName,
            politicalAffiliation: memberAffiliation,
            isCreator: false,
            joined_at: memberRow?.joined_at
          });
        }
      }
    }

    return NextResponse.json({ members });

  } catch (error) {
    console.error('Error fetching members:', error);
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

