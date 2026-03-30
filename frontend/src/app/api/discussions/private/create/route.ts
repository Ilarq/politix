import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { auth, clerkClient, currentUser, getAuth, verifyToken } from '@clerk/nextjs/server';
import { apiDebugEnabled } from '@/lib/server-debug';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

// Generate a unique 5-digit code
function generatePrivateCode(): string {
  return Math.floor(10000 + Math.random() * 90000).toString();
}

export async function POST(request: NextRequest) {
  try {
    const dbg = apiDebugEnabled();
    const body = await request.json();
    const { title, content, username, userId: bodyUserId } = body;
    
    // Try to get user ID from Clerk authentication
    // Use multiple methods for reliability
    let userId = null;
    let authorName = username || 'Anonymous';
    
    if (dbg) console.log('[Private Create] Starting auth check...');
    
    try {
      // Method 1: Try to extract user info from Authorization header (most reliable for API routes)
      const authHeader = request.headers.get('authorization');
      if (dbg) {
        console.log('[Private Create] Authorization header:', {
          hasHeader: !!authHeader,
          startsWithBearer: authHeader?.startsWith('Bearer '),
        });
      }
      
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        
        try {
          // Try to verify the token and get user info
          const verifiedToken = await verifyToken(token, { 
            secretKey: process.env.CLERK_SECRET_KEY,
            issuer: process.env.NEXT_PUBLIC_CLERK_DOMAIN ? `https://${process.env.NEXT_PUBLIC_CLERK_DOMAIN}` : 'https://clerk.debatepolitix.com'
          });
          if (dbg) {
            console.log('[Private Create] Token verification result:', {
              hasVerifiedToken: !!verifiedToken,
              userId: verifiedToken?.sub,
            });
          }
          if (verifiedToken && verifiedToken.sub) {
            userId = verifiedToken.sub;
            
            // Get user details from Clerk
            try {
              const clerkUser = await clerkClient.users.getUser(userId);
              authorName = clerkUser.username || 
                          clerkUser.firstName || 
                          clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                          username || 
                          'Anonymous';
            } catch (userError) {
              console.error('[Private Create] Error fetching user from Clerk:', userError);
              authorName = username || 'Anonymous';
            }
          }
        } catch (tokenError) {
          console.error('[Private Create] Token verification error:', tokenError);
        }
      }
      
      // Method 2: Try getAuth with request (works with middleware)
      if (!userId) {
        try {
          const authResult = getAuth(request);
          if (dbg) {
            console.log('[Private Create] getAuth result:', {
              hasUserId: !!authResult?.userId,
              userId: authResult?.userId,
              hasSessionId: !!authResult?.sessionId,
            });
          }
          if (authResult?.userId) {
            userId = authResult.userId;
          }
        } catch (getAuthError) {
          console.error('[Private Create] getAuth error:', getAuthError);
        }
      }
      
      // Method 3: Try currentUser() (more reliable than auth())
      if (!userId) {
        try {
          const user = await currentUser();
          if (dbg) {
            console.log('[Private Create] currentUser result:', {
              hasUser: !!user,
              userId: user?.id,
              username: user?.username,
            });
          }
          if (user?.id) {
            userId = user.id;
            authorName = user.username || 
                        user.firstName || 
                        user.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                        username || 
                        'Anonymous';
          }
        } catch (currentUserError) {
          console.error('[Private Create] currentUser error:', currentUserError);
        }
      }
      
      // Method 4: Fallback to auth()
      if (!userId) {
        try {
          const authResult = await auth();
          if (dbg) {
            console.log('[Private Create] auth() result:', {
              hasAuthResult: !!authResult,
              userId: authResult?.userId,
              sessionId: authResult?.sessionId,
            });
          }
          userId = authResult?.userId;
        } catch (authError) {
          console.error('[Private Create] auth() error:', authError);
        }
      }
      
      // Get user details from Clerk if we have a userId but no authorName
      if (userId && !authorName) {
        try {
          const clerkUser = await clerkClient.users.getUser(userId);
          authorName = clerkUser.username || 
                      clerkUser.firstName || 
                      clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                      username || 
                      'Anonymous';
        } catch (userError) {
          console.error('[Private Create] Error fetching user from Clerk:', userError);
          authorName = username || 'Anonymous';
        }
      }
    } catch (authError) {
      console.error('[Private Create] Auth error:', authError);
      authorName = username || 'Anonymous';
    }
    
    // Fallback: If no userId found from auth methods, try using userId from request body
    // This is a last resort when routes are in publicRoutes and Clerk auth doesn't work
    if (!userId && bodyUserId && !bodyUserId.startsWith('anon-') && !bodyUserId.startsWith('temp-')) {
      if (dbg) console.log('[Private Create] Using userId from request body as fallback:', bodyUserId);
      userId = bodyUserId;
    }
    
    if (dbg) {
      console.log('[Private Create] Final auth state:', {
        userId,
        authorName,
        hasUserId: !!userId,
        bodyUserId,
      });
    }
    
    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    // Require authentication for private discussions
    if (!userId || userId.startsWith('anon-')) {
      return NextResponse.json({ 
        error: 'You must be signed in to create a private discussion' 
      }, { status: 401 });
    }

    // Get political affiliation
    let politicalAffiliation = null;
    try {
      const clerkUser = await clerkClient.users.getUser(userId);
      
      if (clerkUser.publicMetadata?.politicalAffiliation) {
        politicalAffiliation = clerkUser.publicMetadata.politicalAffiliation as string;
      } else {
        const { data: preferences } = await supabase
          .from('user_preferences')
          .select('preference_value')
          .eq('user_id', userId)
          .eq('preference_key', 'politicalAffiliation')
          .single();
        
        if (preferences?.preference_value) {
          politicalAffiliation = preferences.preference_value;
        }
      }
    } catch (affiliationError) {
      // Silently fail
    }

    // Format author with affiliation if available
    const authorWithAffiliation = politicalAffiliation && 
                                  politicalAffiliation !== 'Not Affiliated' && 
                                  politicalAffiliation !== 'none'
      ? `${authorName}|${politicalAffiliation}`
      : authorName;

    // Generate unique 5-digit code
    let privateCode = generatePrivateCode();
    let isUnique = false;
    let attempts = 0;
    
    while (!isUnique && attempts < 10) {
      const { data: existing } = await supabase
        .from('user_discussions')
        .select('private_code')
        .eq('private_code', privateCode)
        .single();
      
      if (!existing) {
        isUnique = true;
      } else {
        privateCode = generatePrivateCode();
        attempts++;
      }
    }

    if (!isUnique) {
      return NextResponse.json({ 
        error: 'Failed to generate unique code. Please try again.' 
      }, { status: 500 });
    }

    // Create new private discussion
    const newDiscussion = {
      id: randomUUID(),
      title,
      content,
      author: authorWithAffiliation,
      user_id: userId,
      type: 'user_question',
      is_private: true,
      private_code: privateCode,
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    const { data: savedDiscussion, error: insertError } = await supabase
      .from('user_discussions')
      .insert([newDiscussion])
      .select()
      .single();

    if (insertError) {
      return NextResponse.json({ 
        error: 'Failed to create private discussion',
        details: insertError.message 
      }, { status: 500 });
    }

    // Add creator as a member of the private discussion
    const { error: memberError } = await supabase
      .from('private_discussion_members')
      .insert([{
        discussion_id: savedDiscussion.id,
        user_id: userId,
        joined_at: new Date().toISOString()
      }]);

    if (memberError) {
      console.error('Error adding creator to private discussion members:', memberError);
      // Don't fail the request, but log the error
    }

    return NextResponse.json({ 
      success: true, 
      discussion: savedDiscussion,
      privateCode: privateCode
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

