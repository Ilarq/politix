import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    if (!supabase) {
      return NextResponse.json({ 
        success: false,
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // Get the user's preferred username from the database
    // We'll search for any username preference entries
    const { data: usernameEntries, error } = await supabase
      .from('articles')
      .select('content')
      .eq('title', 'USER_PREFERRED_USERNAME')
      .order('published_at', { ascending: false })
      .limit(1);

    if (error) {
      console.error('Error fetching preferred username:', error);
      return NextResponse.json({ 
        success: false,
        error: 'Failed to fetch preferred username' 
      }, { status: 500 });
    }

    const preferredUsername = usernameEntries?.[0]?.content || null;
    
    console.log('Fetched preferred username:', preferredUsername);
    
    return NextResponse.json({ 
      success: true, 
      preferredUsername 
    });
  } catch (error) {
    console.error('Error fetching preferred username:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
