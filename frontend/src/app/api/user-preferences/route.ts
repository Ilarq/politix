import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Use service role key for server-side operations to bypass RLS
// This ensures we can read/write preferences reliably
const supabase = supabaseServiceKey 
  ? createClient(supabaseUrl, supabaseServiceKey)
  : createClient(supabaseUrl, supabaseAnonKey);

export async function GET(request: NextRequest) {
  try {
    console.log('=== GET /api/user-preferences - Starting ===');
    
    let userId: string | null = null;
    
    try {
      const authResult = await auth();
      console.log('Clerk auth() result (GET):', {
        hasAuthResult: !!authResult,
        userId: authResult?.userId,
        sessionId: authResult?.sessionId,
        orgId: authResult?.orgId
      });
      userId = authResult?.userId || null;
    } catch (authError) {
      console.error('Clerk auth() error (GET):', authError);
      console.error('Auth error details:', authError instanceof Error ? authError.message : String(authError));
      // In development, continue without authentication
      userId = null;
    }
    
    console.log('Final userId after auth check (GET):', userId);
    
    // For unauthenticated users, we'll rely on localStorage on the client side
    // and return empty preferences to avoid server-side temporary user management
    if (!userId) {
      console.warn('⚠️ No userId found (GET) - returning empty preferences');
      return NextResponse.json({ preferences: {} });
    }
    
    console.log('✅ UserId found (GET):', userId);

    console.log(`Fetching preferences for user ${userId}`);
    console.log(`Using service role key: ${!!supabaseServiceKey}`);

    // First, try to get all columns to see what we're working with
    let { data: preferences, error } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId);
    
    console.log(`Raw query result - error:`, error);
    console.log(`Raw query result - data:`, preferences);
    
    // If error, log it but try to continue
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
        // Try key/value format
        console.log('Trying alternate column names (key, value)...');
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
      console.error('Error fetching preferences:', error);
      return NextResponse.json({ error: 'Failed to fetch preferences', details: error }, { status: 500 });
    }

    console.log(`Found ${preferences?.length || 0} preferences for user ${userId}:`, preferences);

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

    console.log(`Returning preferences object:`, preferencesObj);

    return NextResponse.json({ preferences: preferencesObj });
  } catch (error) {
    console.error('Error in GET /api/user-preferences:', error);
    return NextResponse.json({ error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    
    console.log('=== POST /api/user-preferences - Starting ===');
    
    try {
      const authResult = await auth();
      console.log('Clerk auth() result:', {
        hasAuthResult: !!authResult,
        userId: authResult?.userId,
        sessionId: authResult?.sessionId,
        orgId: authResult?.orgId
      });
      userId = authResult?.userId || null;
    } catch (authError) {
      console.error('Clerk auth() error:', authError);
      console.error('Auth error details:', authError instanceof Error ? authError.message : String(authError));
      // In development, continue without authentication
      userId = null;
    }
    
    console.log('Final userId after auth check:', userId);
    
    // For unauthenticated users, we'll rely on localStorage on the client side
    // and return success to avoid server-side temporary user management
    if (!userId) {
      console.warn('⚠️ No userId found - returning early with success: true');
      console.warn('This means the save will not persist to database!');
      return NextResponse.json({ 
        success: true, 
        warning: 'No userId - save not persisted',
        userIdWasNull: true
      });
    }
    
    console.log('✅ UserId found:', userId);

    const { key, value } = await request.json();

    if (!key || value === undefined) {
      return NextResponse.json({ error: 'Key and value are required' }, { status: 400 });
    }

    // Convert value to string and ensure it's not empty/null
    const stringValue = String(value);
    
    console.log(`Saving preference for user ${userId}: ${key} = ${stringValue}`);
    console.log(`Using service role key: ${!!supabaseServiceKey}`);
    console.log(`Service role key first 20 chars: ${supabaseServiceKey?.substring(0, 20)}...`);

    // First, check what columns actually exist in the table by trying to select one row
    const { data: testData, error: testError } = await supabase
      .from('user_preferences')
      .select('*')
      .limit(1);
    
    console.log('Test query to check table structure:', { testError, testData, hasData: !!testData?.length });
    
    // Determine which column format is used
    let usesPreferenceKey = false;
    if (testData && testData.length > 0) {
      usesPreferenceKey = 'preference_key' in testData[0];
      console.log('Detected column format:', usesPreferenceKey ? 'preference_key/preference_value' : 'key/value');
    } else {
      // No data yet, try preference_key first (most common)
      usesPreferenceKey = true;
      console.log('No existing data, defaulting to preference_key/preference_value format');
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
    
    console.log(`Upsert attempt (${usesPreferenceKey ? 'preference_key' : 'key'} format):`, { error, data, hasData: !!data?.length });
    
    // If that fails, try the other format
    if (error || !data || data.length === 0) {
      console.log('First format failed, trying alternate column format...', error);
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
      
      console.log(`Alternate upsert attempt (${usesPreferenceKey ? 'preference_key' : 'key'} format):`, { error: result.error, data: result.data, hasData: !!result.data?.length });
      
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

    console.log('Preference saved successfully:', data);
    console.log('Data returned from upsert:', JSON.stringify(data, null, 2));
    
    // CRITICAL: Wait a moment for database to commit
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Verify the save by immediately querying it back
    let verifyResult;
    try {
      verifyResult = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId);
      
      console.log('Verification query - all preferences for user:', JSON.stringify(verifyResult, null, 2));
      console.log('Verification query error:', verifyResult.error);
      console.log('Verification query data:', verifyResult.data);
      console.log('Verification query data length:', verifyResult.data?.length);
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
      const matches = (p.preference_key === key) || (p.key === key);
      if (matches) {
        console.log('Found matching preference:', p);
      }
      return matches;
    });
    
    console.log('Matching preference found:', matchingPref);
    console.log('Looking for key:', key, 'userId:', userId);
    console.log('All preferences keys:', verifyResult.data?.map((p: any) => ({
      preference_key: p.preference_key,
      key: p.key,
      user_id: p.user_id
    })));
    
    if (matchingPref) {
      console.log('✅ Save verified - preference exists in database:', matchingPref);
      const response = { 
        success: true, 
        data, 
        verified: true,
        verificationData: matchingPref,
        allPreferences: verifyResult.data || []
      };
      console.log('Returning verified response:', JSON.stringify(response, null, 2));
      return NextResponse.json(response);
    } else {
      console.warn('⚠️ Save verification failed - preference not found in database');
      console.warn('All preferences returned:', verifyResult.data);
      console.warn('Verification query had error:', verifyResult.error);
      
      // Return success but with verification failure
      const response = { 
        success: true, 
        data, 
        verified: false,
        warning: 'Save succeeded but verification failed - preference may not be in database',
        allPreferences: verifyResult.data || [],
        verificationError: verifyResult.error ? verifyResult.error.message : null,
        searchedKey: key,
        searchedUserId: userId
      };
      console.log('Returning unverified response:', JSON.stringify(response, null, 2));
      return NextResponse.json(response);
    }
  } catch (error) {
    console.error('Caught error in POST /api/user-preferences:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack');
    return NextResponse.json({ 
      error: 'Internal server error', 
      details: error instanceof Error ? error.message : String(error),
      success: false
    }, { status: 500 });
  }
}