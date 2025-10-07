import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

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
    
    if (!userId && !sessionId) {
      return NextResponse.json({ 
        error: 'No user ID or session ID provided' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Get or create session
    let session;
    if (sessionId) {
      const { data: existingSession, error: fetchError } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('session_id', sessionId)
        .single();

      if (fetchError && fetchError.code !== 'PGRST116') {
        console.error('Error fetching session:', fetchError);
        return NextResponse.json({ error: 'Failed to fetch session' }, { status: 500 });
      }

      if (existingSession) {
        session = existingSession;
      } else {
        // Create new session
        const { data: newSession, error: createError } = await supabase
          .from('user_sessions')
          .insert({
            session_id: sessionId,
            user_id: userId,
            is_guest: !userId
          })
          .select()
          .single();

        if (createError) {
          console.error('Error creating session:', createError);
          return NextResponse.json({ error: 'Failed to create session' }, { status: 500 });
        }

        session = newSession;
      }
    } else {
      // Create new session with generated ID
      const newSessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      const { data: newSession, error: createError } = await supabase
        .from('user_sessions')
        .insert({
          session_id: newSessionId,
          user_id: userId,
          is_guest: !userId
        })
        .select()
        .single();

      if (createError) {
        console.error('Error creating session:', createError);
        return NextResponse.json({ error: 'Failed to create session' }, { status: 500 });
      }

      session = newSession;
    }

    return NextResponse.json({
      success: true,
      session: {
        id: session.session_id,
        userId: session.user_id,
        isGuest: session.is_guest,
        createdAt: session.created_at
      }
    });
  } catch (error) {
    console.error('Error managing user session:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sessionId, userId, isGuest } = body;

    if (!sessionId) {
      return NextResponse.json({ 
        error: 'Session ID is required' 
      }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Update session
    const { data, error } = await supabase
      .from('user_sessions')
      .upsert({
        session_id: sessionId,
        user_id: userId || null,
        is_guest: isGuest || false,
        updated_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('Error updating session:', error);
      return NextResponse.json({ error: 'Failed to update session' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      session: data
    });
  } catch (error) {
    console.error('Error updating session:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
