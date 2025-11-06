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

    // Try both column name formats to handle different schema versions
    let { data: preferences, error } = await supabase
      .from('user_preferences')
      .select('preference_key, preference_value')
      .eq('user_id', userId);
    
    // If that fails or returns empty, try with 'key' and 'value' columns
    if (error || !preferences || preferences.length === 0) {
      console.log('Trying alternate column names (key, value)...');
      const result = await supabase
        .from('user_preferences')
        .select('key, value')
        .eq('user_id', userId);
      
      if (!result.error && result.data && result.data.length > 0) {
        preferences = result.data.map((p: any) => ({
          preference_key: p.key,
          preference_value: p.value
        }));
        error = null;
      }
    }

    if (error) {
      console.error('Error fetching preferences:', error);
      return NextResponse.json({ error: 'Failed to fetch preferences', details: error }, { status: 500 });
    }

    console.log(`Found ${preferences?.length || 0} preferences for user ${userId}:`, preferences);

    // Convert array to object
    const preferencesObj = preferences?.reduce((acc, pref) => {
      acc[pref.preference_key] = pref.preference_value;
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
    
    // If that fails, try with 'key' and 'value' columns
    if (error) {
      console.log('Trying alternate column names (key, value) for upsert...');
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
      
      if (!result.error) {
        error = null;
        data = result.data;
      }
    }

    if (error) {
      console.error('Error saving preference:', error);
      return NextResponse.json({ error: 'Failed to save preference', details: error.message }, { status: 500 });
    }

    console.log('Preference saved successfully:', data);

    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}