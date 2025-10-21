import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { generateApiUserId } from '@/lib/user-id-manager';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    const { discussionId } = await request.json();
    
    if (!discussionId) {
      return NextResponse.json({ error: 'Discussion ID is required' }, { status: 400 });
    }

    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // console.log('Auth error in discussions/participants POST:', authError);
    }

    const persistentUserId = request.headers.get('x-persistent-user-id');
    if (!userId && persistentUserId) {
      userId = persistentUserId;
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 401 });
    }

    // Check if the user has already joined this discussion
    const { data: existingParticipation, error: checkError } = await supabase
      .from('discussion_participants')
      .select('*')
      .eq('user_id', userId)
      .eq('discussion_id', discussionId)
      .single();

    if (checkError && checkError.code !== 'PGRST116') { // PGRST116 means no rows found
      console.error('Error checking existing participation:', checkError);
      return NextResponse.json({ error: 'Failed to check participation' }, { status: 500 });
    }

    if (existingParticipation) {
      return NextResponse.json({ 
        success: true, 
        participation: existingParticipation,
        message: 'User already joined this discussion' 
      });
    }

    // Record new participation
    const { data: newParticipation, error: insertError } = await supabase
      .from('discussion_participants')
      .insert([{ user_id: userId, discussion_id: discussionId }])
      .select()
      .single();

    if (insertError) {
      console.error('Error recording participation:', insertError);
      return NextResponse.json({ error: 'Failed to record participation' }, { status: 500 });
    }

    return NextResponse.json({ success: true, participation: newParticipation });

  } catch (error) {
    console.error('Error in discussions/participants POST:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const discussionId = searchParams.get('discussionId');

    if (!discussionId) {
      return NextResponse.json({ error: 'Discussion ID is required' }, { status: 400 });
    }

    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // console.log('Auth error in discussions/participants GET:', authError);
    }

    const persistentUserId = request.headers.get('x-persistent-user-id');
    if (!userId && persistentUserId) {
      userId = persistentUserId;
    }

    if (!userId) {
      return NextResponse.json({ hasJoined: false, joinedAt: null });
    }

    const { data, error } = await supabase
      .from('discussion_participants')
      .select('joined_at')
      .eq('user_id', userId)
      .eq('discussion_id', discussionId)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 means no rows found
      console.error('Error fetching participation status:', error);
      return NextResponse.json({ error: 'Failed to fetch participation status' }, { status: 500 });
    }

    return NextResponse.json({ hasJoined: !!data, joinedAt: data?.joined_at || null });

  } catch (error) {
    console.error('Error in discussions/participants GET:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

