import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { auth } from '@clerk/nextjs/server';
import { getUserIdFromRequest } from '@/lib/user-id-helper';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Convert article ID to UUID format (same as used in comments API)
function articleIdToUUID(articleId: string): string {
  const hash = crypto.createHash('md5').update(articleId).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
}

// POST: Track user interest in an article
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { articleId, interested } = body;

    if (!articleId) {
      return NextResponse.json({ error: 'Article ID is required' }, { status: 400 });
    }

    // Get user ID
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // Continue with anonymous user
    }

    if (!userId) {
      userId = getUserIdFromRequest(body);
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 401 });
    }

    const articleUUID = articleIdToUUID(articleId);

    // Upsert user interest
    const { data, error } = await supabase
      .from('user_interests')
      .upsert({
        user_id: userId,
        article_id: articleId,
        article_uuid: articleUUID,
        interested: interested !== false, // true for thumbs up, false for thumbs down
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,article_uuid'
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: 'Failed to save interest' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      interest: data 
    });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// GET: Get user interests for recommendation algorithm
export async function GET(request: NextRequest) {
  try {
    // Get user ID
    let userId = null;
    try {
      const authResult = await auth();
      userId = authResult?.userId;
    } catch (authError) {
      // Continue with anonymous user
    }

    if (!userId) {
      const { searchParams } = new URL(request.url);
      userId = searchParams.get('userId') || getUserIdFromRequest({});
    }

    if (!userId) {
      return NextResponse.json({ interests: [] });
    }

    // Get all user interests (only interested = true ones for recommendations)
    const { data: interests, error } = await supabase
      .from('user_interests')
      .select('*')
      .eq('user_id', userId)
      .eq('interested', true)
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ interests: [] });
    }

    return NextResponse.json({ 
      interests: interests || []
    });
  } catch (error) {
    return NextResponse.json({ interests: [] });
  }
}






