import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    // Try to get user ID from Clerk
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available');
    }

    // If no user ID, try to get session ID from headers
    const sessionId = request.headers.get('x-session-id');
    
    console.log('User preferences GET - userId:', userId, 'sessionId:', sessionId);
    
    if (!userId && !sessionId) {
      console.log('No user ID or session ID provided');
      return NextResponse.json({ 
        error: 'No user ID or session ID provided' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get preferences for the user or session
    const { data: preferences, error } = await supabase
      .from('user_preferences')
      .select('preference_key, preference_value')
      .eq(userId ? 'user_id' : 'session_id', userId || sessionId);

    if (error) {
      console.error('Error fetching user preferences:', error);
      return NextResponse.json({ error: 'Failed to fetch preferences' }, { status: 500 });
    }

    // Convert to object format
    const preferencesObj = preferences?.reduce((acc, pref) => {
      acc[pref.preference_key] = pref.preference_value;
      return acc;
    }, {} as Record<string, string>) || {};

    return NextResponse.json({
      success: true,
      preferences: preferencesObj
    });
  } catch (error) {
    console.error('Error fetching user preferences:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { preferenceKey, preferenceValue } = body;

    console.log('User preferences POST - preferenceKey:', preferenceKey, 'preferenceValue:', preferenceValue);

    if (!preferenceKey || preferenceValue === undefined) {
      console.log('Missing preference key or value');
      return NextResponse.json({ 
        error: 'Preference key and value are required' 
      }, { status: 400 });
    }

    // Try to get user ID from Clerk
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      console.log('Clerk auth not available');
    }

    // If no user ID, try to get session ID from headers
    const sessionId = request.headers.get('x-session-id');
    
    console.log('User preferences POST - userId:', userId, 'sessionId:', sessionId);
    
    if (!userId && !sessionId) {
      console.log('No user ID or session ID provided for POST');
      return NextResponse.json({ 
        error: 'No user ID or session ID provided' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Upsert preference
    const { data, error } = await supabase
      .from('user_preferences')
      .upsert({
        user_id: userId || null,
        session_id: sessionId || null,
        preference_key: preferenceKey,
        preference_value: preferenceValue,
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('Error saving user preference:', error);
      return NextResponse.json({ error: 'Failed to save preference' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      preference: data
    });
  } catch (error) {
    console.error('Error saving user preference:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
