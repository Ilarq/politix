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
    
    let userId: string | null = null;
    
    try {
      const authResult = await auth();
      userId = authResult?.userId || null;
    } catch (authError) {
      // In development, continue without authentication
      userId = null;
    }
    
    // For unauthenticated users, we'll rely on localStorage on the client side
    // and return empty preferences to avoid server-side temporary user management
    if (!userId) {
      return NextResponse.json({ preferences: {} });
    }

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
    
    try {
      const authResult = await auth();
      userId = authResult?.userId || null;
    } catch (authError) {
      // In development, continue without authentication
      userId = null;
    }
    
    // For unauthenticated users, we'll rely on localStorage on the client side
    // and return success to avoid server-side temporary user management
    if (!userId) {
      return NextResponse.json({ success: true });
    }

    const { key, value } = await request.json();

    if (!key || value === undefined) {
      return NextResponse.json({ error: 'Key and value are required' }, { status: 400 });
    }

    // Convert value to string and ensure it's not empty/null
    const stringValue = String(value);
    
    console.log(`Saving preference for user ${userId}: ${key} = ${stringValue}`);
    console.log(`Using service role key: ${!!supabaseServiceKey}`);
    console.log(`Service role key first 20 chars: ${supabaseServiceKey?.substring(0, 20)}...`);

    // First, check what columns actually exist in the table
    const { data: testData, error: testError } = await supabase
      .from('user_preferences')
      .select('*')
      .limit(1);
    
    console.log('Test query to check table structure:', { testError, testData, hasData: !!testData?.length });

    // Try both column name formats - try preference_key/preference_value first
    let { error, data } = await supabase
      .from('user_preferences')
      .upsert({
        user_id: userId,
        preference_key: key,
        preference_value: stringValue,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,preference_key'
      })
      .select();
    
    console.log('First upsert attempt result:', { error, data, hasData: !!data?.length });
    
    // If that fails, try with 'key' and 'value' columns
    if (error || !data || data.length === 0) {
      console.log('Trying alternate column names (key, value) for upsert...', error);
      const result = await supabase
        .from('user_preferences')
        .upsert({
          user_id: userId,
          key: key,
          value: stringValue,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id,key'
        })
        .select();
      
      console.log('Second upsert attempt result:', { error: result.error, data: result.data, hasData: !!result.data?.length });
      
      if (!result.error && result.data && result.data.length > 0) {
        error = null;
        data = result.data;
      } else {
        console.error('Both upsert attempts failed or returned no data:', result.error || 'No data returned');
        // Try a simple insert instead of upsert
        const insertResult = await supabase
          .from('user_preferences')
          .insert({
            user_id: userId,
            preference_key: key,
            preference_value: stringValue,
            updated_at: new Date().toISOString()
          })
          .select();
        
        console.log('Insert attempt result:', { error: insertResult.error, data: insertResult.data });
        
        if (!insertResult.error && insertResult.data) {
          error = null;
          data = insertResult.data;
        } else {
          error = insertResult.error || result.error || error;
        }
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
    
    // Verify the save by immediately querying it back
    // Try both column name formats
    let verifyResult = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .eq('preference_key', key)
      .maybeSingle();
    
    // If that fails, try with 'key' column
    if (verifyResult.error || !verifyResult.data) {
      verifyResult = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId)
        .eq('key', key)
        .maybeSingle();
    }
    
    console.log('Verification query result:', verifyResult);
    
    if (!verifyResult.error && verifyResult.data) {
      console.log('✅ Save verified - preference exists in database:', verifyResult.data);
    } else {
      console.warn('⚠️ Save verification failed - preference may not be in database:', verifyResult.error);
      // Try one more time with a broader query
      const allPrefs = await supabase
        .from('user_preferences')
        .select('*')
        .eq('user_id', userId);
      console.log('All preferences for user:', allPrefs);
    }

    return NextResponse.json({ success: true, data, verified: !!verifyResult.data });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}