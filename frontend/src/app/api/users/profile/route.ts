import { NextRequest, NextResponse } from 'next/server';
import { useAuth } from '@clerk/nextjs';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, oldUsername } = body;
    
    console.log('Username update request received:', { username, oldUsername, body });
    
    if (!username) {
      console.log('Username update failed: Username is required');
      return NextResponse.json({ 
        error: 'Username is required' 
      }, { status: 400 });
    }

    // Validate username
    if (username.length < 3 || username.length > 20) {
      return NextResponse.json({ 
        error: 'Username must be between 3 and 20 characters' 
      }, { status: 400 });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return NextResponse.json({ 
        error: 'Username can only contain letters, numbers, and underscores' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ 
        error: 'Database not configured' 
      }, { status: 500 });
    }

    // Check if username is already taken (only if it's different from old username)
    if (oldUsername !== username) {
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

      if (isTaken) {
        return NextResponse.json({ 
          error: 'Username is already taken' 
        }, { status: 400 });
      }
    }

    // If oldUsername is provided, update all existing comments with the old username
    if (oldUsername && oldUsername !== username) {
      console.log(`Updating comments from "${oldUsername}" to "${username}"`);
      
      const { data: commentsToUpdate, error: selectError } = await supabase
        .from('comments')
        .select('id, author')
        .eq('author', oldUsername);

      console.log(`Found ${commentsToUpdate?.length || 0} comments to update:`, commentsToUpdate);

      if (selectError) {
        console.error('Error selecting comments to update:', selectError);
        return NextResponse.json({ 
          error: 'Failed to select comments for update' 
        }, { status: 500 });
      }

      const { data: updatedComments, error: updateError } = await supabase
        .from('comments')
        .update({ author: username })
        .eq('author', oldUsername)
        .select('id, author');

      if (updateError) {
        console.error('Error updating existing comments:', updateError);
        return NextResponse.json({ 
          error: 'Failed to update existing comments' 
        }, { status: 500 });
      }

      console.log(`Successfully updated ${updatedComments?.length || 0} comments from "${oldUsername}" to "${username}"`);
      console.log('Updated comments:', updatedComments);
    } else {
      console.log('No oldUsername provided or username unchanged, skipping comment updates');
    }

    // Store the user's preferred username for future comments
    // We'll use a simple key-value approach in the articles table
    const usernameHash = crypto.createHash('md5').update(`username-${username}`).digest('hex');
    const usernameId = `${usernameHash.substring(0, 8)}-${usernameHash.substring(8, 12)}-${usernameHash.substring(12, 16)}-${usernameHash.substring(16, 20)}-${usernameHash.substring(20, 32)}`;
    
    console.log(`Storing preferred username "${username}" with ID: ${usernameId}`);
    
    const { data: storedUsername, error: usernameStoreError } = await supabase
      .from('articles')
      .upsert({
        id: usernameId,
        title: 'USER_PREFERRED_USERNAME',
        content: username,
        source: 'Politix',
        url: '#username-preference',
        published_at: new Date().toISOString()
      })
      .select();

    if (usernameStoreError) {
      console.error('Error storing preferred username:', usernameStoreError);
    } else {
      console.log(`Successfully stored preferred username "${username}" for future comments:`, storedUsername);
    }

    return NextResponse.json({ 
      success: true, 
      message: 'Username updated successfully',
      username 
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { username } = body;
    
    if (!username) {
      return NextResponse.json({ 
        error: 'Username is required' 
      }, { status: 400 });
    }

    // Validate username
    if (username.length < 3 || username.length > 20) {
      return NextResponse.json({ 
        error: 'Username must be between 3 and 20 characters' 
      }, { status: 400 });
    }

    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return NextResponse.json({ 
        error: 'Username can only contain letters, numbers, and underscores' 
      }, { status: 400 });
    }

    // In a real app, you would update the user's profile in the database
    // For now, we'll just return success
    return NextResponse.json({ 
      success: true, 
      message: 'Username updated successfully',
      username 
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    // In a real app, you would fetch the user's profile from the database
    // For now, we'll return a default profile
    return NextResponse.json({ 
      success: true, 
      profile: {
        username: 'Anonymous',
        politicalAffiliation: 'Independent',
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching profile:', error);
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}

