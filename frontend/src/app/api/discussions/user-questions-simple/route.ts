import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { auth, clerkClient } from '@clerk/nextjs/server';
import { apiDebugEnabled } from '@/lib/server-debug';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Use service role key for server-side queries that need to bypass RLS
// (e.g., reading other users' preferences for display)
const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

// Helper to create a fresh Supabase client with service key
const getServiceSupabase = () => {
  if (supabaseServiceKey) {
    return createClient(supabaseUrl, supabaseServiceKey);
  }
  return supabase;
};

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
    const dbg = apiDebugEnabled();
    if (dbg) {
      console.log('[API] Service key check:', {
        hasServiceKey: !!supabaseServiceKey,
        serviceKeyLength: supabaseServiceKey?.length || 0,
        serviceKeyPrefix: supabaseServiceKey?.substring(0, 10) || 'none',
      });
    }
    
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
        
        // Handle anonymous/temporary users - try to find their real account by username
        if (question.user_id && (question.user_id.startsWith('temp-user') || question.user_id.startsWith('anon-'))) {
          let politicalAffiliation: string | null = null;
          
          // First, check if affiliation is already in the stored author field
          if (storedAuthor.includes('|')) {
            const parts = storedAuthor.split('|');
            const extractedAffiliation = parts[1]?.trim();
            if (extractedAffiliation && extractedAffiliation !== 'Not Affiliated' && extractedAffiliation !== 'none' && extractedAffiliation !== '') {
              politicalAffiliation = extractedAffiliation;
              if (dbg) {
                console.log(
                  `[API] Found affiliation in stored author for anonymous user ${cleanAuthorName}: ${politicalAffiliation}`
                );
              }
            }
          }
          
          // If no affiliation in stored author, try to find the user by username to get their real user_id
          if (!politicalAffiliation && cleanAuthorName && cleanAuthorName !== 'Anonymous') {
            try {
              // Try to find a user with this username in Clerk
              const allUsers = await clerkClient.users.getUserList({ limit: 500 });
              const matchingUser = allUsers.find(u => 
                u.username === cleanAuthorName ||
                u.firstName === cleanAuthorName ||
                (u.emailAddresses?.[0]?.emailAddress?.split('@')[0] === cleanAuthorName)
              );
              
              if (matchingUser) {
                if (dbg) {
                  console.log(
                    `[API] Found real user for anonymous username ${cleanAuthorName}: ${matchingUser.id}`
                  );
                }

                // Get affiliation from Clerk metadata
                if (matchingUser.publicMetadata?.politicalAffiliation) {
                  const affiliation = matchingUser.publicMetadata.politicalAffiliation as string;
                  if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation.trim() !== '') {
                    politicalAffiliation = affiliation;
                    if (dbg) {
                      console.log(
                        `[API] Found affiliation from Clerk for ${cleanAuthorName}: ${politicalAffiliation}`
                      );
                    }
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
                        if (dbg) {
                          console.log(
                            `[API] Found affiliation from Supabase for ${cleanAuthorName}: ${politicalAffiliation}`
                          );
                        }
                      }
                    }
                  }
                }
              }
            } catch (lookupError) {
              if (dbg) {
                console.error(`[API] Error looking up user by username ${cleanAuthorName}:`, lookupError);
              }
            }
          }
          
          // Format author with affiliation if we found one
          const authorWithAffiliation = politicalAffiliation 
            ? `${cleanAuthorName}|${politicalAffiliation}`
            : cleanAuthorName;
          
          return {
            ...question,
            author: authorWithAffiliation,
            politicalAffiliation: politicalAffiliation
          };
        }

        // For real users, ALWAYS fetch affiliation from database
        if (question.user_id) {
          let authorName = cleanAuthorName;
          let politicalAffiliation: string | null = null;
          
          // Step 1: Get username from Clerk
          try {
            const clerkUser = await clerkClient.users.getUser(question.user_id);
            authorName = clerkUser.username || 
                         clerkUser.firstName || 
                         clerkUser.emailAddresses?.[0]?.emailAddress?.split('@')[0] || 
                         cleanAuthorName || 
                         'Anonymous';
            
            // Step 2: Try Clerk public metadata for affiliation (but don't stop here)
            if (clerkUser.publicMetadata?.politicalAffiliation) {
              const affiliation = clerkUser.publicMetadata.politicalAffiliation as string;
              if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation.trim() !== '') {
                politicalAffiliation = affiliation;
              }
            }
          } catch (clerkError) {
            // Clerk lookup failed, use stored author name
            authorName = cleanAuthorName;
          }
          
          // Step 3: ALWAYS check Supabase user_preferences table for ALL users
          // This is the most reliable source and should be checked regardless of Clerk result
          // Use service role key to bypass RLS and read other users' preferences
          try {
            // CRITICAL: Always use service role key for reading other users' preferences
            const serviceSupabase = getServiceSupabase();
            
            const { data: preferences, error: prefError } = await serviceSupabase
              .from('user_preferences')
              .select('preference_key, preference_value')
              .eq('user_id', question.user_id);
            
            if (dbg) {
              console.log(`[API] Fetching preferences for user ${question.user_id} (${authorName}):`, {
                prefError: prefError?.message,
                preferencesCount: preferences?.length || 0,
                hasServiceKey: !!supabaseServiceKey,
                usingServiceKey: !!supabaseServiceKey,
                preferences: preferences,
              });
            }

            if (prefError) {
              if (dbg) {
                console.error(
                  `[API] Error fetching preferences for user ${question.user_id} (${authorName}):`,
                  prefError
                );
              }
              // If RLS error, try with service key explicitly
              if (prefError.message?.includes('row-level security') || prefError.message?.includes('RLS')) {
                if (dbg) {
                  console.log(`[API] RLS error detected, retrying with service key...`);
                }
                if (supabaseServiceKey) {
                  const serviceSupabase = createClient(supabaseUrl, supabaseServiceKey);
                  const { data: retryPrefs, error: retryError } = await serviceSupabase
                    .from('user_preferences')
                    .select('preference_key, preference_value')
                    .eq('user_id', question.user_id);
                  
                  if (!retryError && retryPrefs) {
                    const politicalPref = retryPrefs.find(p => 
                      p.preference_key === 'politicalAffiliation' || 
                      p.preference_key === 'political_affiliation' ||
                      p.preference_key?.toLowerCase() === 'politicalaffiliation'
                    );
                    
                    if (politicalPref?.preference_value) {
                      const affiliation = String(politicalPref.preference_value).trim();
                      if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation !== '') {
                        politicalAffiliation = affiliation;
                        if (dbg) {
                          console.log(
                            `[API] ✓ Found affiliation (retry) for user ${question.user_id} (${authorName}): ${affiliation}`
                          );
                        }
                      }
                    }
                  }
                }
              }
            }
            
            if (!prefError && preferences && preferences.length > 0) {
              // Try both 'politicalAffiliation' and 'political_affiliation' keys (case variations)
              const politicalPref = preferences.find(p => 
                p.preference_key === 'politicalAffiliation' || 
                p.preference_key === 'political_affiliation' ||
                p.preference_key?.toLowerCase() === 'politicalaffiliation'
              );
              
              if (politicalPref?.preference_value) {
                const affiliation = String(politicalPref.preference_value).trim();
                if (affiliation && affiliation !== 'Not Affiliated' && affiliation !== 'none' && affiliation !== '') {
                  politicalAffiliation = affiliation;
                  if (dbg) {
                    console.log(
                      `[API] ✓ Found affiliation for user ${question.user_id} (${authorName}): ${affiliation}`
                    );
                  }
                }
              } else if (dbg) {
                console.log(
                  `[API] No politicalAffiliation preference found for user ${question.user_id} (${authorName}). Available keys:`,
                  preferences.map((p) => p.preference_key)
                );
              }
            } else if (!prefError && dbg) {
              console.log(`[API] No preferences found for user ${question.user_id} (${authorName})`);
            }
          } catch (prefError) {
            if (dbg) {
              console.error(`[API] Exception fetching preferences for user ${question.user_id}:`, prefError);
            }
          }
          
          // Step 4: Fallback to stored author field if still no affiliation found
          if (!politicalAffiliation && storedAuthor.includes('|')) {
            const parts = storedAuthor.split('|');
            const extractedAffiliation = parts[1]?.trim();
            if (extractedAffiliation && extractedAffiliation !== 'Not Affiliated' && extractedAffiliation !== 'none' && extractedAffiliation !== '') {
              politicalAffiliation = extractedAffiliation;
            }
          }
          
          // ALWAYS format author with affiliation if we have one
          const authorWithAffiliation = politicalAffiliation 
            ? `${authorName}|${politicalAffiliation}`
            : authorName;
          
            if (dbg) {
              console.log(`[API] Final result for user ${question.user_id} (${authorName}):`, {
                originalAuthor: question.author,
                cleanAuthorName,
                authorName,
                politicalAffiliation,
                authorWithAffiliation,
                user_id: question.user_id,
                hasServiceKey: !!supabaseServiceKey,
              });
            }
            
            // CRITICAL: If we found an affiliation, ensure it's in the author field
            // Even if politicalAffiliation is null, check if it was in the original author field
            let finalAuthor = authorWithAffiliation;
            let finalPoliticalAffiliation = politicalAffiliation;
            
            // If we didn't find affiliation but the original author had it, preserve it
            if (!finalPoliticalAffiliation && storedAuthor.includes('|')) {
              const parts = storedAuthor.split('|');
              const extractedAffiliation = parts[1]?.trim();
              if (extractedAffiliation && extractedAffiliation !== 'Not Affiliated' && extractedAffiliation !== 'none' && extractedAffiliation !== '') {
                finalPoliticalAffiliation = extractedAffiliation;
                finalAuthor = `${authorName}|${extractedAffiliation}`;
                if (dbg) {
                  console.log(
                    `[API] Preserved affiliation from original author field: ${extractedAffiliation}`
                  );
                }
              }
            }
            
            // Return question with affiliation in both formats
            return {
              ...question,
              author: finalAuthor, // Always include affiliation in author field if available
              politicalAffiliation: finalPoliticalAffiliation // Also include as separate field
            };
        }
        
        // If no user_id, extract affiliation from stored author if present
        let politicalAffiliation: string | null = null;
        if (storedAuthor.includes('|')) {
          const parts = storedAuthor.split('|');
          const extractedAffiliation = parts[1]?.trim();
          if (extractedAffiliation && extractedAffiliation !== 'Not Affiliated' && extractedAffiliation !== 'none' && extractedAffiliation !== '') {
            politicalAffiliation = extractedAffiliation;
          }
        }
        
        return {
          ...question,
          author: storedAuthor,
          politicalAffiliation: politicalAffiliation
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
