import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth, clerkClient, currentUser, getAuth } from '@clerk/nextjs/server';
import { apiDebugEnabled } from '@/lib/server-debug';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

const getServiceSupabase = () => {
  if (supabaseServiceKey) {
    return createClient(supabaseUrl, supabaseServiceKey);
  }
  return supabase;
};

export async function GET(request: NextRequest) {
  try {
    const dbg = apiDebugEnabled();
    // Try to get user ID from Clerk authentication
    // Use multiple methods for reliability
    let userId = null;
    
    // Check query parameter for userId (fallback)
    const { searchParams } = new URL(request.url);
    const queryUserId = searchParams.get('userId');
    
    if (dbg) console.log('[Private List] Starting auth check...', { queryUserId });
    
    try {
      // Method 1: Try getAuth with request (works with middleware - most reliable)
      try {
        const authResult = getAuth(request);
        if (dbg) {
          console.log('[Private List] getAuth result:', {
            hasUserId: !!authResult?.userId,
            userId: authResult?.userId,
            hasSessionId: !!authResult?.sessionId,
          });
        }
        if (authResult?.userId) {
          userId = authResult.userId;
        }
      } catch (getAuthError) {
        console.error('[Private List] getAuth error:', getAuthError);
      }
      
      // Method 2: Try currentUser() (more reliable than auth())
      if (!userId) {
        try {
          const user = await currentUser();
          if (dbg) {
            console.log('[Private List] currentUser result:', {
              hasUser: !!user,
              userId: user?.id,
              username: user?.username,
            });
          }
          if (user?.id) {
            userId = user.id;
          }
        } catch (currentUserError) {
          console.error('[Private List] currentUser error:', currentUserError);
        }
      }
      
      // Method 3: Fallback to auth()
      if (!userId) {
        try {
          const authResult = await auth();
          if (dbg) {
            console.log('[Private List] auth() result:', {
              hasAuthResult: !!authResult,
              userId: authResult?.userId,
              sessionId: authResult?.sessionId,
            });
          }
          userId = authResult?.userId;
        } catch (authError) {
          console.error('[Private List] auth() error:', authError);
        }
      }
    } catch (authError) {
      console.error('[Private List] Auth error:', authError);
    }
    
    // Fallback: If no userId found from auth methods, try using userId from query parameter
    // This is a last resort when routes are in publicRoutes and Clerk auth doesn't work
    if (!userId && queryUserId && !queryUserId.startsWith('anon-') && !queryUserId.startsWith('temp-')) {
      if (dbg) console.log('[Private List] Using userId from query parameter as fallback:', queryUserId);
      userId = queryUserId;
    }
    
    if (dbg) console.log('[Private List] Final auth state:', { userId, hasUserId: !!userId, queryUserId });

    if (!userId || userId.startsWith('anon-')) {
      return NextResponse.json({ 
        success: true,
        discussions: [] 
      });
    }

    // Get all private discussions the user is a member of OR created
    const { data: memberships, error: membershipError } = await supabase
      .from('private_discussion_members')
      .select('discussion_id')
      .eq('user_id', userId);

    if (membershipError) {
      console.error('[Private List] Error fetching memberships:', membershipError);
      // Continue - we'll still check for discussions the user created
    }

    // Get discussion IDs from memberships
    const membershipDiscussionIds = memberships?.map(m => m.discussion_id) || [];
    
    // Also get discussions where the user is the creator
    const { data: createdDiscussions, error: createdError } = await supabase
      .from('user_discussions')
      .select('id')
      .eq('user_id', userId)
      .eq('is_private', true);

    if (createdError) {
      console.error('[Private List] Error fetching created discussions:', createdError);
    }

    const createdDiscussionIds = createdDiscussions?.map(d => d.id) || [];
    
    // Combine both sets of discussion IDs (remove duplicates)
    const allDiscussionIds = Array.from(new Set([...membershipDiscussionIds, ...createdDiscussionIds]));

    if (allDiscussionIds.length === 0) {
      return NextResponse.json({ 
        success: true,
        discussions: [] 
      });
    }

    const discussionIds = allDiscussionIds;

    // Fetch the discussions (including private_code)
    const { data: discussions, error: discussionsError } = await supabase
      .from('user_discussions')
      .select('*')
      .in('id', discussionIds)
      .eq('is_private', true)
      .order('created_at', { ascending: false });

    if (discussionsError) {
      return NextResponse.json({ 
        error: 'Failed to fetch discussions',
        details: discussionsError.message 
      }, { status: 500 });
    }

    // Fetch user information for each discussion (similar to user-questions-simple)
    const discussionsWithUserInfo = await Promise.all(
      (discussions || []).map(async (discussion) => {
        const storedAuthor = discussion.author || 'Anonymous';
        const cleanAuthorName = storedAuthor.split('|')[0] || 'Anonymous';
        
        let authorName = cleanAuthorName;
        let politicalAffiliation: string | null = null;
        
        if (discussion.user_id && !discussion.user_id.startsWith('anon-') && !discussion.user_id.startsWith('temp-user')) {
          try {
            const clerkUser = await clerkClient.users.getUser(discussion.user_id);
            authorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                         cleanAuthorName || 
                         'Anonymous';
            
            if (clerkUser.publicMetadata?.politicalAffiliation) {
              const affiliation = clerkUser.publicMetadata.politicalAffiliation as string;
              if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation.trim() !== '') {
                politicalAffiliation = affiliation;
              }
            }
          } catch (clerkError) {
            authorName = cleanAuthorName;
          }
          
          // Check Supabase user_preferences
          try {
            const serviceSupabase = getServiceSupabase();
            const { data: preferences } = await serviceSupabase
              .from('user_preferences')
              .select('preference_key, preference_value')
              .eq('user_id', discussion.user_id);
            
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
          } catch (prefError) {
            // Silently fail
          }
        }
        
        // Fallback to stored author field
        if (!politicalAffiliation && storedAuthor.includes('|')) {
          const parts = storedAuthor.split('|');
          const extractedAffiliation = parts[1]?.trim();
          if (extractedAffiliation && extractedAffiliation !== 'Not Affiliated' && extractedAffiliation !== 'none' && extractedAffiliation !== '') {
            politicalAffiliation = extractedAffiliation;
          }
        }
        
        const authorWithAffiliation = politicalAffiliation 
          ? `${authorName}|${politicalAffiliation}`
          : authorName;
        
        return {
          ...discussion,
          author: authorWithAffiliation,
          politicalAffiliation: politicalAffiliation
        };
      })
    );

    return NextResponse.json({ 
      success: true, 
      discussions: discussionsWithUserInfo || [] 
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

