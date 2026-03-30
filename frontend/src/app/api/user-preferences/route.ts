import { NextRequest, NextResponse } from 'next/server';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { auth, currentUser } from '@clerk/nextjs/server';

const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const debugUserPreferences = process.env.DEBUG_USER_PREFERENCES === '1';

/** Server routes must use service role to bypass RLS (Clerk IDs are not Supabase auth.uid()). */
function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return null;
  }
  if (supabaseServiceKey) {
    return createClient(url, supabaseServiceKey);
  }
  return createClient(url, anonKey);
}

export async function GET(request: NextRequest) {
  try {
    let userId: string | null = null;

    const headerUserId = request.headers.get('x-user-id');
    if (headerUserId) {
      userId = headerUserId;
    } else {
      try {
        const user = await currentUser();
        if (user?.id) {
          userId = user.id;
        } else {
          const authResult = await auth();
          userId = authResult?.userId || null;
        }
      } catch (authError) {
        console.error('Clerk auth error (GET):', authError);
        userId = null;
      }
    }

    if (!userId) {
      return NextResponse.json({ preferences: {} });
    }

    const supabase = getSupabase();
    if (!supabase) {
      console.warn(
        'GET /api/user-preferences: Supabase not configured (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY). Returning empty preferences.'
      );
      return NextResponse.json({ preferences: {} });
    }

    let { data: preferences, error } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId);

    if (debugUserPreferences) {
      console.log('[user-preferences GET]', { userId, error, rowCount: preferences?.length });
    }

    if (error) {
      console.error('Error with * select, trying specific columns...', error);
      
      // Try preference_key/preference_value format
      const result1 = await supabase
        .from('user_preferences')
        .select('preference_key, preference_value')
        .eq('user_id', userId);
      
      if (!result1.error && result1.data) {
        preferences = result1.data;
        error = null;
      } else {
        const result2 = await supabase
          .from('user_preferences')
          .select('key, value')
          .eq('user_id', userId);
        
        if (!result2.error && result2.data) {
          preferences = result2.data.map((p: any) => ({
            preference_key: p.key,
            preference_value: p.value
          }));
          error = null;
        } else {
          error = result2.error || result1.error;
        }
      }
    }

    if (error) {
      // Do not 500: keeps the app usable when RLS blocks anon key, table is missing, or DB is down.
      // Fix locally: set SUPABASE_SERVICE_ROLE_KEY in .env.local (see .env.local.example).
      console.error('Error fetching preferences (returning empty object):', error);
      return NextResponse.json({ preferences: {} });
    }

    // Convert array to object - handle both column name formats
    const preferencesObj = preferences?.reduce((acc, pref: any) => {
      // Handle both 'preference_key'/'preference_value' and 'key'/'value' formats
      const key = pref.preference_key || pref.key;
      const value = pref.preference_value || pref.value;
      if (key && value !== undefined) {
        acc[key] = value;
      }
      return acc;
    }, {} as Record<string, string>) || {};

    return NextResponse.json({ preferences: preferencesObj });
  } catch (error) {
    console.error('Error in GET /api/user-preferences:', error);
    return NextResponse.json({ error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;

    // First, try to get userId from request body (passed from client)
    // Read body once and extract all needed values
    let body;
    try {
      body = await request.json();
    } catch (parseError) {
      console.error('Error parsing request body:', parseError);
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    
    const { key, value, userId: bodyUserId } = body;
    
    // Validate key and value first
    if (!key || value === undefined) {
      return NextResponse.json({ error: 'Key and value are required' }, { status: 400 });
    }
    
    // Get userId - try multiple sources
    if (bodyUserId) {
      userId = bodyUserId;
    } else {
      const headerUserId = request.headers.get('x-user-id');
      if (headerUserId) {
        userId = headerUserId;
      } else {
        try {
          const user = await currentUser();
          if (user?.id) {
            userId = user.id;
          } else {
            const authResult = await auth();
            userId = authResult?.userId || null;
          }
        } catch (authError) {
          console.error('Clerk auth error (POST):', authError);
          userId = null;
        }
      }
    }

    if (!userId) {
      return NextResponse.json({
        success: true,
        warning: 'No userId - save not persisted',
        userIdWasNull: true,
      });
    }

    const supabase = getSupabase();
    if (!supabase) {
      console.warn(
        'POST /api/user-preferences: Supabase not configured (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).'
      );
      return NextResponse.json(
        {
          success: false,
          error:
            'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local (and SUPABASE_SERVICE_ROLE_KEY for server-side reads/writes).',
        },
        { status: 503 }
      );
    }

    // Convert value to string and ensure it's not empty/null
    const stringValue = String(value);

    // First, check what columns actually exist in the table by trying to select one row
    const { data: testData, error: testError } = await supabase
      .from('user_preferences')
      .select('*')
      .limit(1);
    
    let usesPreferenceKey = false;
    if (testData && testData.length > 0) {
      usesPreferenceKey = 'preference_key' in testData[0];
    } else {
      usesPreferenceKey = true;
    }

    // Use the correct column format based on what exists
    let { error, data } = await supabase
      .from('user_preferences')
      .upsert(
        usesPreferenceKey 
          ? {
              user_id: userId,
              preference_key: key,
              preference_value: stringValue,
              updated_at: new Date().toISOString()
            }
          : {
              user_id: userId,
              key: key,
              value: stringValue,
              updated_at: new Date().toISOString()
            },
        {
          onConflict: usesPreferenceKey ? 'user_id,preference_key' : 'user_id,key'
        }
      )
      .select();

    if (debugUserPreferences) {
      console.log('[user-preferences POST] upsert', {
        usesPreferenceKey,
        error: error?.message,
        hasData: !!data?.length,
      });
    }

    if (error && (error.code === '23505' || error.message?.includes('duplicate') || error.message?.includes('unique'))) {
      // Delete existing preference first
      const deleteResult = await supabase
        .from('user_preferences')
        .delete()
        .eq('user_id', userId)
        .eq(usesPreferenceKey ? 'preference_key' : 'key', key);

      // Then insert
      const insertResult = await supabase
        .from('user_preferences')
        .insert(
          usesPreferenceKey 
            ? {
                user_id: userId,
                preference_key: key,
                preference_value: stringValue,
                updated_at: new Date().toISOString()
              }
            : {
                user_id: userId,
                key: key,
                value: stringValue,
                updated_at: new Date().toISOString()
              }
        )
        .select();
      
      if (!insertResult.error && insertResult.data) {
        error = null;
        data = insertResult.data;
      } else {
        error = insertResult.error || error;
        console.error('Insert after delete failed:', insertResult.error);
      }
    }

    if (error || !data || data.length === 0) {
      usesPreferenceKey = !usesPreferenceKey;
      const result = await supabase
        .from('user_preferences')
        .upsert(
          usesPreferenceKey 
            ? {
                user_id: userId,
                preference_key: key,
                preference_value: stringValue,
                updated_at: new Date().toISOString()
              }
            : {
                user_id: userId,
                key: key,
                value: stringValue,
                updated_at: new Date().toISOString()
              },
          {
            onConflict: usesPreferenceKey ? 'user_id,preference_key' : 'user_id,key'
          }
        )
        .select();

      if (!result.error && result.data && result.data.length > 0) {
        error = null;
        data = result.data;
      } else {
        console.error('Both upsert attempts failed:', { firstError: error, secondError: result.error });
        error = result.error || error;
      }
    }

    if (error) {
      console.error('Error saving preference:', error);
      return NextResponse.json({ error: 'Failed to save preference', details: error.message }, { status: 500 });
    }

    if (!data || data.length === 0) {
      console.error('No data returned from upsert/insert');
      return NextResponse.json({ error: 'Save succeeded but no data returned', details: 'Database may have accepted the save but not returned confirmation' }, { status: 500 });
    }

    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Verify the save by immediately querying it back
    let verifyResult;
    try {
      verifyResult = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId);
    } catch (verifyError) {
      console.error('Error during verification query:', verifyError);
      return NextResponse.json({ 
        success: true, 
        data, 
        verified: false,
        warning: 'Save succeeded but verification query threw an error',
        verificationError: verifyError instanceof Error ? verifyError.message : String(verifyError),
        allPreferences: []
      });
    }
    
    // Filter by key in the results since we don't know which column name format
    const matchingPref = verifyResult.data?.find((p: any) => {
      return (p.preference_key === key) || (p.key === key);
    });

    if (matchingPref) {
      return NextResponse.json({
        success: true,
        data,
        verified: true,
        verificationData: matchingPref,
        allPreferences: verifyResult.data || [],
      });
    }

    if (debugUserPreferences) {
      console.warn('[user-preferences POST] verification missed key', { key, userId, verifyError: verifyResult.error });
    }

    return NextResponse.json({
      success: true,
      data,
      verified: false,
      warning: 'Save succeeded but verification failed - preference may not be in database',
      allPreferences: verifyResult.data || [],
      verificationError: verifyResult.error ? verifyResult.error.message : null,
      searchedKey: key,
      searchedUserId: userId,
    });
  } catch (error) {
    console.error('Caught error in POST /api/user-preferences:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        details: error instanceof Error ? error.message : String(error),
        success: false,
      },
      { status: 500 }
    );
  }
}