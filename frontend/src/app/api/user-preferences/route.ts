import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    console.log('=== USER PREFERENCES API DEBUG START ===');
    console.log('Supabase URL:', supabaseUrl);
    console.log('Supabase Key exists:', !!supabaseKey);
    
    let userId: string | null = null;
    
    try {
      const authResult = await auth();
      userId = authResult?.userId || null;
      console.log('User ID from Clerk:', userId);
    } catch (authError) {
      console.log('Clerk auth failed (expected in development):', authError instanceof Error ? authError.message : 'Unknown error');
      // In development, continue without authentication
      userId = null;
    }
    
    // For unauthenticated users, we'll rely on localStorage on the client side
    // and return empty preferences to avoid server-side temporary user management
    if (!userId) {
      console.log('No authenticated user, returning empty preferences');
      return NextResponse.json({ preferences: {} });
    }

    console.log('Attempting to fetch preferences for user:', userId);
    const { data: preferences, error } = await supabase
      .from('user_preferences')
      .select('preference_key, preference_value')
      .eq('user_id', userId);

    console.log('Supabase response - data:', preferences, 'error:', error);
    if (error) {
      console.error('Error fetching user preferences:', error);
      return NextResponse.json({ error: 'Failed to fetch preferences', details: error }, { status: 500 });
    }

    // Convert array to object
    const preferencesObj = preferences.reduce((acc, pref) => {
      acc[pref.preference_key] = pref.preference_value;
      return acc;
    }, {} as Record<string, string>);

    return NextResponse.json({ preferences: preferencesObj });
  } catch (error) {
    console.error('Error in user preferences API:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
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
      console.log('Clerk auth failed (expected in development):', authError instanceof Error ? authError.message : 'Unknown error');
      // In development, continue without authentication
      userId = null;
    }
    
    // For unauthenticated users, we'll rely on localStorage on the client side
    // and return success to avoid server-side temporary user management
    if (!userId) {
      console.log('No authenticated user, returning success (preferences saved to localStorage)');
      return NextResponse.json({ success: true });
    }

    const { key, value } = await request.json();

    if (!key || value === undefined) {
      return NextResponse.json({ error: 'Key and value are required' }, { status: 400 });
    }

    const { error } = await supabase
      .from('user_preferences')
      .upsert({
        user_id: userId,
        preference_key: key,
        preference_value: String(value),
        updated_at: new Date().toISOString()
      });

    if (error) {
      console.error('Error saving user preference:', error);
      return NextResponse.json({ error: 'Failed to save preference' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in user preferences API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}