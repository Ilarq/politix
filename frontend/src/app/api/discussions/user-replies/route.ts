import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { xpPostArgument, isClerkUserId } from '@/lib/server-xp';
import { enforceRateLimit } from '@/lib/api-security';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Helper to create a fresh Supabase client with service key
const getServiceSupabase = () => {
  if (supabaseServiceKey) {
    return createClient(supabaseUrl, supabaseServiceKey);
  }
  return supabase;
};

export async function POST(request: NextRequest) {
  try {
    let rateUserId: string | null = null;
    try {
      const a = await auth();
      rateUserId = a.userId ?? null;
    } catch {
      rateUserId = null;
    }
    const rl = enforceRateLimit(request, {
      routeId: 'user-replies-post',
      max: rateUserId ? 80 : 35,
      windowMs: 60_000,
      userId: rateUserId,
    });
    if (rl) return rl;

    const body = await request.json();
    const { content, discussionId, parentReplyId, politicalAffiliation, username, userId } = body;


    if (!content || !discussionId) {
      return NextResponse.json({ error: 'Content and discussion ID are required' }, { status: 400 });
    }

    // Use the userId provided by the frontend, or generate one if not provided
    let authorName = username || 'Anonymous';
    const finalUserId = userId || `user-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;

    // If this is a guest user, fetch their guest username from the database
    if (finalUserId.startsWith('guest-')) {
      const { data: guestMember } = await supabase
        .from('private_discussion_members')
        .select('guest_username')
        .eq('user_id', finalUserId)
        .eq('discussion_id', discussionId)
        .single();
      
      if (guestMember?.guest_username) {
        authorName = guestMember.guest_username;
      }
    }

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

    let clerkId: string | null = null;
    try {
      const a = await auth();
      clerkId = a.userId ?? null;
    } catch {
      clerkId = null;
    }
    const xpUserId =
      clerkId || (isClerkUserId(userId) ? userId : isClerkUserId(finalUserId) ? finalUserId : null);
    await xpPostArgument(xpUserId);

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
    
    // Fetch current usernames, avatars, and political affiliations from Clerk (only for real users)
    const userMap = new Map<
      string,
      { username: string; politicalAffiliation: string | null; imageUrl: string | null }
    >();
    for (const userId of userIds) {
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        const currentUsername = clerkUser.username || 
                              clerkUser.firstName || 
                              clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                              'Anonymous';
        
        // Get political affiliation from Clerk metadata
        let politicalAffiliation: string | null = null;
        if (clerkUser.publicMetadata?.politicalAffiliation) {
          const affiliation = clerkUser.publicMetadata.politicalAffiliation as string;
          if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation.trim() !== '') {
            politicalAffiliation = affiliation;
          }
        }
        
        // If not in Clerk, check Supabase preferences
        if (!politicalAffiliation) {
          const serviceSupabase = getServiceSupabase();
          const { data: preferences } = await serviceSupabase
            .from('user_preferences')
            .select('preference_key, preference_value')
            .eq('user_id', userId);
          
          if (preferences && preferences.length > 0) {
            const politicalPref = preferences.find(p => 
              p.preference_key === 'politicalAffiliation' || 
              p.preference_key === 'political_affiliation' ||
              p.preference_key?.toLowerCase() === 'politicalaffiliation'
            );
            
            if (politicalPref?.preference_value) {
              const affiliation = String(politicalPref.preference_value).trim();
              if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation !== '') {
                politicalAffiliation = affiliation;
              }
            }
          }
        }
        
        userMap.set(userId, {
          username: currentUsername,
          politicalAffiliation,
          imageUrl: clerkUser.imageUrl ?? null,
        });
      } catch (error) {
        userMap.set(userId, { username: 'Anonymous', politicalAffiliation: null, imageUrl: null });
      }
    }

    // Format the replies using current usernames and affiliations from Clerk (or stored name for fake users)
    const formattedReplies = await Promise.all(replies.map(async (reply) => {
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
          authorImageUrl: null,
          user: {
            username: authorName,
            politicalAffiliation: reply.political_affiliation || 'Not Affiliated',
            referralCount: 0 // Fake users don't have referrals
          }
        };
      }
      
      // Use current username from Clerk if available, otherwise use stored name
      const storedAuthor = reply.author || 'Anonymous';
      const cleanAuthorName = storedAuthor.split('|')[0] || 'Anonymous';
      
      let authorName = cleanAuthorName;
      let politicalAffiliation: string | null = null;
      let authorImageUrl: string | null = null;

      // Check if user_id is anonymous/temporary - try to find real account by username
      if (reply.user_id && (reply.user_id.startsWith('anon-') || reply.user_id.startsWith('temp-user'))) {
        // First check if affiliation is in stored author field
        if (storedAuthor.includes('|')) {
          const parts = storedAuthor.split('|');
          const extractedAffiliation = parts[1]?.trim();
          if (extractedAffiliation && extractedAffiliation !== 'Not Affiliated' && extractedAffiliation !== 'none' && extractedAffiliation !== '') {
            politicalAffiliation = extractedAffiliation;
          }
        }
        
        // If no affiliation in stored author, try to find user by username
        if (!politicalAffiliation && cleanAuthorName && cleanAuthorName !== 'Anonymous') {
          try {
            const allUsers = await clerkClient.users.getUserList({ limit: 500 });
            const matchingUser = allUsers.find(u => 
              u.username === cleanAuthorName ||
              u.firstName === cleanAuthorName ||
              (u.emailAddresses?.[0]?.emailAddress?.split('@')[0] === cleanAuthorName)
            );
            
            if (matchingUser) {
              authorImageUrl = matchingUser.imageUrl ?? null;
              // Get affiliation from Clerk metadata
              if (matchingUser.publicMetadata?.politicalAffiliation) {
                const affiliation = matchingUser.publicMetadata.politicalAffiliation as string;
                if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation.trim() !== '') {
                  politicalAffiliation = affiliation;
                }
              }
              
              // If not in Clerk, check Supabase preferences
              if (!politicalAffiliation) {
                const serviceSupabase = getServiceSupabase();
                const { data: preferences } = await serviceSupabase
                  .from('user_preferences')
                  .select('preference_key, preference_value')
                  .eq('user_id', matchingUser.id);
                
                if (preferences && preferences.length > 0) {
                  const politicalPref = preferences.find(p => 
                    p.preference_key === 'politicalAffiliation' || 
                    p.preference_key === 'political_affiliation' ||
                    p.preference_key?.toLowerCase() === 'politicalaffiliation'
                  );
                  
                  if (politicalPref?.preference_value) {
                    const affiliation = String(politicalPref.preference_value).trim();
                    if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation !== '') {
                      politicalAffiliation = affiliation;
                    }
                  }
                }
              }
            }
          } catch (lookupError) {
            // Silently fail - will use stored affiliation or null
          }
        }
      } else if (reply.user_id && userMap.has(reply.user_id)) {
        // Real user - get from userMap
        const userInfo = userMap.get(reply.user_id)!;
        authorName = userInfo.username;
        politicalAffiliation = userInfo.politicalAffiliation;
        authorImageUrl = userInfo.imageUrl ?? null;
      } else {
        // Fallback to stored author
        authorName = cleanAuthorName;
        // Check if stored author has affiliation
        if (storedAuthor.includes('|')) {
          const parts = storedAuthor.split('|');
          const extractedAffiliation = parts[1]?.trim();
          if (extractedAffiliation && extractedAffiliation !== 'Not Affiliated' && extractedAffiliation !== 'none' && extractedAffiliation !== '') {
            politicalAffiliation = extractedAffiliation;
          }
        }
        // Fallback to stored political_affiliation field
        if (!politicalAffiliation && reply.political_affiliation) {
          politicalAffiliation = reply.political_affiliation;
        }
      }
      
      // Fix undefined usernames
      if (!authorName || authorName === 'undefined' || authorName.startsWith('undefined')) {
        authorName = 'Anonymous';
      }
      
      // Format author with affiliation if we have one
      const authorWithAffiliation = politicalAffiliation 
        ? `${authorName}|${politicalAffiliation}`
        : authorName;
      
      return {
        id: reply.id,
        content: reply.content,
        author: authorWithAffiliation, // Include affiliation in author field
        userId: reply.user_id,
        discussion_id: reply.discussion_id,
        parent_reply_id: reply.parent_reply_id,
        created_at: reply.created_at,
        createdAt: reply.created_at,
        timestamp: reply.created_at,
        upvotes: reply.upvotes,
        downvotes: reply.downvotes,
        replies: [],
        authorImageUrl,
        user: {
          username: authorName,
          politicalAffiliation: politicalAffiliation || 'Not Affiliated',
          referralCount: reply.user_id ? (referralMap.get(reply.user_id) || 0) : 0
        },
        politicalAffiliation: politicalAffiliation // Also include as separate field
      };
    }));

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