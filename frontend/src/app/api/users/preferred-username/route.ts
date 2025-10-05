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
      .select('content, published_at')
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
    const lastUpdated = usernameEntries?.[0]?.published_at || null;
    
    console.log('Fetched preferred username:', preferredUsername);
    console.log('Last updated:', lastUpdated);
    console.log('All username entries:', usernameEntries);
    
    return NextResponse.json({ 
      success: true, 
      preferredUsername,
      lastUpdated,
      hasPreferredUsername: !!preferredUsername
    });
  } catch (error) {
    console.error('Error fetching preferred username:', error);
    return NextResponse.json({ 
      success: false,
      error: 'Internal server error' 
    }, { status: 500 });
  }
}
