import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    console.log('=== USER PREFERENCES API DEBUG START ===');
    const authResult = await auth();
    const userId = authResult?.userId;
    console.log('User ID:', userId);
    
    if (!userId) {
      console.log('No user ID, returning 401');
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await auth();
    const userId = authResult?.userId;
    
    if (!userId) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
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