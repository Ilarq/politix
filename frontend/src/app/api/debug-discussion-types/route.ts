import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    // Get user ID from Clerk authentication
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
      console.log('Debug API - Clerk auth result:', { userId, hasUserId: !!userId });
    } catch (authError) {
      console.log('Clerk auth not available for debug API:', authError);
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    if (!userId) {
      return NextResponse.json({ error: 'User authentication required' }, { status: 401 });
    }

    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 500 });
    }

    // Fetch ALL discussions for this user to see what types exist
    const { data: allDiscussions, error } = await supabase
      .from('user_discussions')
      .select('id, title, type, article_id, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching all discussions:', error);
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }

    // Group by type to see what we have
    const typeGroups = allDiscussions?.reduce((acc, discussion) => {
      const type = discussion.type || 'null';
      if (!acc[type]) {
        acc[type] = [];
      }
      acc[type].push({
        id: discussion.id,
        title: discussion.title,
        article_id: discussion.article_id
      });
      return acc;
    }, {} as Record<string, any[]>) || {};

    return NextResponse.json({
      success: true,
      totalDiscussions: allDiscussions?.length || 0,
      typeGroups,
      rawDiscussions: allDiscussions
    });
  } catch (error) {
    console.error('Error in debug API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
