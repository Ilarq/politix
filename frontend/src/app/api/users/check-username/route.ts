import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, currentUsername } = body;
    
    if (!username) {
      return NextResponse.json({ 
        error: 'Username is required' 
      }, { status: 400 });
    }

    // If the username is the same as current, it's available
    if (username === currentUsername) {
      return NextResponse.json({ 
        available: true,
        message: 'Username is available' 
      });
    }

    if (!supabase) {
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // Check if username exists in comments table
    const { data: existingComments, error: commentsError } = await supabase
      .from('comments')
      .select('author')
      .eq('author', username)
      .limit(1);

    if (commentsError) {
      console.error('Error checking username in comments:', commentsError);
      return NextResponse.json({ 
        error: 'Failed to check username availability' 
      }, { status: 500 });
    }

    // Check if username exists in stored preferred usernames
    const usernameHash = crypto.createHash('md5').update(`username-${username}`).digest('hex');
    const usernameId = `${usernameHash.substring(0, 8)}-${usernameHash.substring(8, 12)}-${usernameHash.substring(12, 16)}-${usernameHash.substring(16, 20)}-${usernameHash.substring(20, 32)}`;
    
    const { data: existingUsername, error: usernameError } = await supabase
      .from('articles')
      .select('content')
      .eq('id', usernameId)
      .eq('title', 'USER_PREFERRED_USERNAME')
      .limit(1);

    if (usernameError) {
      console.error('Error checking stored username:', usernameError);
      return NextResponse.json({ 
        error: 'Failed to check username availability' 
      }, { status: 500 });
    }

    // Username is taken if it exists in comments or stored usernames
    const isTaken = (existingComments && existingComments.length > 0) || 
                   (existingUsername && existingUsername.length > 0);

    return NextResponse.json({ 
      available: !isTaken,
      message: isTaken ? 'Username is already taken' : 'Username is available'
    });

  } catch (error) {
    console.error('Error checking username:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

