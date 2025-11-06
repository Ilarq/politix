import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { auth, clerkClient } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Use service role key for server-side queries that need to bypass RLS
// (e.g., reading other users' preferences for display)
const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

export async function POST(request: NextRequest) {
  try {
    
    const body = await request.json();
    const { title, content, username } = body;
    
    
    // Try to get user ID from Clerk authentication
    let userId = null;
    let authorName = username || 'Anonymous'; // Use username from request body first
    
    
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      
      if (userId) {
        // Get user info from Clerk
        const clerkUser = await clerkClient.users.getUser(userId);
        authorName = clerkUser.username || 
                    clerkUser.firstName || 
                    clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                    username || 
                    'Anonymous';
      }
    } catch (authError) {
      // Keep the username from request body if auth fails
      authorName = username || 'Anonymous';
    }
    


    if (!title || !content) {
      return NextResponse.json({ 
        error: 'Title and content are required' 
      }, { status: 400 });
    }

    // If no user ID, use a fallback for anonymous users
    if (!userId) {
      // Generate a fallback user ID for anonymous users
      userId = `anon-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      // Use the username from request body if available, otherwise Anonymous
      authorName = username || 'Anonymous';
    }

    // Get political affiliation for the author (if authenticated)
    let politicalAffiliation = null;
    if (userId && !userId.startsWith('anon-')) {
      try {
        const clerkUser = await clerkClient.users.getUser(userId);
        
        // Check Clerk public metadata
        if (clerkUser.publicMetadata?.politicalAffiliation) {
          politicalAffiliation = clerkUser.publicMetadata.politicalAffiliation as string;
        } else {
          // Fallback to user_preferences table
          // Note: user_preferences uses key-value pairs, not a political_affiliation column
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
        // Silently fail - will create without affiliation
      }
    }

    // Format author with affiliation if available
    const authorWithAffiliation = politicalAffiliation && 
                                  politicalAffiliation !== 'Not Affiliated' && 
                                  politicalAffiliation !== 'none'
      ? `${authorName}|${politicalAffiliation}`
      : authorName;

    // Create new user question in the database
    const newQuestion = {
      id: randomUUID(),
      title,
      content,
      author: authorWithAffiliation, // Store with affiliation
      user_id: userId,
      type: 'user_question',
      created_at: new Date().toISOString(),
      upvotes: 0,
      downvotes: 0,
      comment_count: 0,
      top_comment: null
    };

    const { data, error } = await supabase
      .from('user_discussions')
      .insert([newQuestion])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ 
        error: 'Failed to save user question',
        details: error.message 
      }, { status: 500 });
    }


    return NextResponse.json({ 
      success: true, 
      question: data 
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    
    // Try to get user ID from Clerk authentication, but don't fail if not available
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
    }
    
    
    const { data: questions, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('type', 'user_question')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ 
        error: 'Failed to fetch user questions',
        details: error.message 
      }, { status: 500 });
    }

    // Fetch user information for each question to get correct author names and political affiliation
    const questionsWithUserInfo = await Promise.all(
      (questions || []).map(async (question) => {
        const storedAuthor = question.author || 'Anonymous';
        const cleanAuthorName = storedAuthor.split('|')[0] || 'Anonymous';
        
        // Skip Clerk lookup for temporary users (they start with 'temp-user')
        if (question.user_id && question.user_id.startsWith('temp-user')) {
          return {
            ...question,
            author: cleanAuthorName,
            politicalAffiliation: null
          };
        }

        // Try to get user info from Clerk for real users
        if (question.user_id) {
          let authorName = cleanAuthorName;
          let politicalAffiliation: string | null = null;
          
          // Try Clerk first for username and affiliation
          try {
            const clerkUser = await clerkClient.users.getUser(question.user_id);
            authorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                         cleanAuthorName || 
                         'Anonymous';
            
            // Check Clerk public metadata for political affiliation
            if (clerkUser.publicMetadata?.politicalAffiliation) {
              const affiliation = clerkUser.publicMetadata.politicalAffiliation as string;
              if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none') {
                politicalAffiliation = affiliation;
              }
            }
          } catch (clerkError) {
            // Clerk lookup failed, use stored author name
            authorName = cleanAuthorName;
          }
          
          // If no affiliation from Clerk, try Supabase user_preferences table
          if (!politicalAffiliation) {
            try {
              const { data: preferences, error: prefError } = await supabase
                .from('user_preferences')
                .select('preference_key, preference_value')
                .eq('user_id', question.user_id);
              
              if (prefError) {
                console.error(`Supabase pref error for user ${question.user_id}:`, prefError);
              }
              
              if (!prefError && preferences && preferences.length > 0) {
                // Log all preferences for debugging
                console.log(`Found ${preferences.length} preferences for user ${question.user_id}:`, preferences);
                const politicalPref = preferences.find(p => p.preference_key === 'politicalAffiliation');
                if (politicalPref?.preference_value) {
                  const affiliation = politicalPref.preference_value;
                  console.log(`Found political pref value: "${affiliation}" for user ${question.user_id}`);
                  if (affiliation !== 'Not Affiliated' && affiliation !== 'none') {
                    politicalAffiliation = affiliation;
                  } else {
                    console.log(`Affiliation "${affiliation}" filtered out (Not Affiliated or none)`);
                  }
                } else {
                  console.log(`No politicalAffiliation preference found for user ${question.user_id}`);
                }
              } else if (!prefError) {
                console.log(`No preferences found for user ${question.user_id}`);
              }
            } catch (prefError) {
              console.error(`Error fetching preferences for user ${question.user_id}:`, prefError);
            }
          }
          
          // Log for debugging - remove after confirming it works
          if (question.user_id && !politicalAffiliation) {
            console.log(`No affiliation found for user ${question.user_id} (author: ${authorName})`);
          } else if (politicalAffiliation) {
            console.log(`Found affiliation for user ${question.user_id}: ${politicalAffiliation}`);
          }
          
          // Return question with separate politicalAffiliation field
          return {
            ...question,
            author: authorName,
            politicalAffiliation: politicalAffiliation
          };
        }
        
        // If no user_id, return stored author without affiliation
        return {
          ...question,
          author: cleanAuthorName,
          politicalAffiliation: null
        };
      })
    );

    return NextResponse.json({ 
      success: true, 
      questions: questionsWithUserInfo || [] 
    });

  } catch (error) {
    return NextResponse.json({ 
      error: 'Internal server error',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
